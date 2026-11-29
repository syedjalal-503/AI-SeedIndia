// AI-SeedIndia backend.
// Keeps the Groq key off the browser, streams AI answers, and exposes the
// prototype JSON datasets so a database can replace them later.
//
// Run: node --env-file=.env server.js
import express from "express";
import cors from "cors";
import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attachUser, ensureDemoUser } from "./lib/auth.js";
import { reverseGeocode } from "./lib/seedbanks.js";
import authRoutes from "./routes/auth.js";
import voiceRoutes from "./routes/voice.js";
import seedBankRoutes from "./routes/seedbanks.js";
import agriCycleRoutes from "./routes/agricycle.js";
import notificationRoutes from "./routes/notifications.js";

const app = express();
const PORT = Number(process.env.PORT || 8787);
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// Resolve the repo-level /data folder regardless of the launch directory.
const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(here, "..", "data");
const CONTRIBUTIONS_FILE = path.join(DATA_DIR, "contributions.json");

app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));
app.use(attachUser);

app.use("/api/auth", authRoutes);
app.use("/api/voice", voiceRoutes);
app.use("/api/seed-banks", seedBankRoutes);
app.use("/api/agricycle", agriCycleRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/api/geo/reverse", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "lat and lng are required." });
  }
  res.json({ location: await reverseGeocode(lat, lng) });
});

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */

const GUARDRAILS = `You are Agro Voice, the AI-SeedIndia agricultural assistant inside a biodiversity prototype for traditional Indian crop varieties.
Rules you must never break:
1. Use ONLY the context data supplied in this conversation. It is prototype data and may be unverified.
2. Never invent traits, tolerance levels, yields, genetics, dates, citations, URLs or statistics.
3. If something is not in the context, answer exactly "Not in the data." and say what record would be needed.
4. Do not make a climate suitability guarantee. Region climate values are estimates unless the context says otherwise.
5. Mention the evidence strength and at least one data gap when discussing a recommendation.
6. Keep the answer under 150 words. Plain language, short sentences, at most 4 bullet points.
7. Never give medical, legal or financial advice. Do not tell a farmer to replace a crop without local extension advice.`;

const LANGUAGE_GUIDE = {
  en: "Answer in simple Indian English.",
  hi: "Answer in simple Hindi (Devanagari). Keep variety names in Latin script when that is how they are stored.",
  te: "Answer in simple Telugu. Keep variety names in Latin script when that is how they are stored.",
  ta: "Answer in simple Tamil. Keep variety names in Latin script when that is how they are stored.",
  kn: "Answer in simple Kannada. Keep variety names in Latin script when that is how they are stored.",
  ml: "Answer in simple Malayalam. Keep variety names in Latin script when that is how they are stored.",
  mr: "Answer in simple Marathi. Keep variety names in Latin script when that is how they are stored.",
  bn: "Answer in simple Bengali. Keep variety names in Latin script when that is how they are stored.",
  or: "Answer in simple Odia. Keep variety names in Latin script when that is how they are stored.",
  pa: "Answer in simple Punjabi (Gurmukhi). Keep variety names in Latin script when that is how they are stored.",
  gu: "Answer in simple Gujarati. Keep variety names in Latin script when that is how they are stored.",
};

function normalizeLanguage(language) {
  const code = String(language || "en").toLowerCase().split("-")[0];
  return LANGUAGE_GUIDE[code] ? code : "en";
}

const languageRule = (language) => LANGUAGE_GUIDE[normalizeLanguage(language)];

/** Build the first user message carrying the selected data. */
function contextMessage(context, language) {
  return `Here is the only data you may use. Treat it as unverified prototype data unless evidence strength says otherwise.

${JSON.stringify(context, null, 2)}

${languageRule(language)}

Answer the user's question using only this data.`;
}

/** Legacy request shape used by the existing cross-matrix page. */
function legacyMessages({ parentA, parentB, goal, outcome, question }, language) {
  return [
    { role: "system", content: GUARDRAILS },
    {
      role: "user",
      content: contextMessage(
        { type: "cross", parentA, parentB, breederGoal: goal, storedOutcome: outcome },
        language,
      ),
    },
    {
      role: "user",
      content:
        question ||
        "Explain this cross and what I should check before doing it.",
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Groq streaming proxy                                                */
/* ------------------------------------------------------------------ */

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    model: process.env.GROQ_MODEL || null,
    dataDir: DATA_DIR,
  });
});

app.post("/api/groq", async (req, res) => {
  const body = req.body || {};

  if (!process.env.GROQ_API_KEY) {
    return res.status(500).json({ error: "GROQ_API_KEY is missing on the server." });
  }
  if (!process.env.GROQ_MODEL) {
    return res.status(500).json({ error: "GROQ_MODEL is missing on the server." });
  }

  // Accept either the new chat shape or the original cross shape.
  let messages;
  const language = normalizeLanguage(body.language);
  if (Array.isArray(body.messages) && body.messages.length) {
    messages = [
      { role: "system", content: GUARDRAILS },
      { role: "user", content: contextMessage(body.context || {}, language) },
      { role: "system", content: languageRule(language) },
      ...body.messages
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
        .slice(-12)
        .map((m) => ({ role: m.role, content: String(m.content).slice(0, 3000) })),
    ];
  } else if (body.parentA && body.parentB && body.outcome) {
    messages = legacyMessages(body, language);
  } else {
    return res
      .status(400)
      .json({ error: "Send messages[] or the legacy parentA/parentB/outcome payload." });
  }

  const stream = body.stream !== false;
  const controller = new AbortController();
  // Abort only if the client really disconnects. Listening on `req` close fires
  // as soon as the request body is consumed and would kill the upstream call.
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const groqResponse = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL,
        temperature: 0.2,
        // gpt-oss models spend completion tokens on internal reasoning before
        // writing the answer; 500 could leave non-English answers empty.
        max_tokens: 1200,
        stream,
        messages,
      }),
      signal: controller.signal,
    });

    if (!groqResponse.ok) {
      const data = await groqResponse.json().catch(() => ({}));
      const message =
        groqResponse.status === 401
          ? "Groq rejected the API key. Update GROQ_API_KEY in backend/.env and restart the server."
          : data?.error?.message || "Groq request failed.";
      return res.status(groqResponse.status).json({ error: message });
    }

    // Non-streaming fallback (also used by older clients).
    if (!stream) {
      const data = await groqResponse.json();
      return res.json({
        answer: data.choices?.[0]?.message?.content?.trim() || "No answer returned.",
      });
    }

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const reader = groqResponse.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // Groq emits SSE lines; forward each JSON delta as our own SSE event.
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        } catch {
          // Ignore malformed keepalive frames.
        }
      }
    }
    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    if (res.writableEnded) return;
    if (err.name === "AbortError") {
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Groq request timed out." })}\n\n`);
        res.end();
      } else {
        res.status(504).json({ error: "Groq request timed out after 45 seconds." });
      }
      return;
    }
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: "Stream interrupted." })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: err.message || "Groq request failed." });
    }
  } finally {
    clearTimeout(timeout);
  }
});

/* ------------------------------------------------------------------ */
/* Dataset endpoints (read-only)                                       */
/* ------------------------------------------------------------------ */

async function readJson(file) {
  return JSON.parse(await readFile(path.join(DATA_DIR, file), "utf8"));
}

/* ------------------------------------------------------------------ */
/* Voice query extraction                                              */
/* ------------------------------------------------------------------ */

const EXTRACT_STRESS = ["drought", "flood", "salinity", "heat", "other"];
const EXTRACT_SEASONS = ["Kharif", "Rabi", "Summer"];
const EXTRACT_INTENTS = ["recommend", "combine", "explain", "evidence", "gaps"];

app.post("/api/extract", async (req, res) => {
  const transcript = String(req.body?.transcript || "").trim().slice(0, 1200);
  if (!transcript) {
    return res.status(400).json({ error: "Send a transcript to extract inputs from." });
  }
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) {
    return res.status(500).json({ error: "GROQ_API_KEY or GROQ_MODEL is missing on the server." });
  }

  try {
    const [varietyFile, regionFile] = await Promise.all([
      readJson("varieties.json"),
      readJson("regions.json"),
    ]);
    const crops = [...new Set(varietyFile.varieties.map((v) => v.crop))].sort();
    const regions = regionFile.regions.map((r) => ({
      id: r.id,
      district: r.district,
      state: r.state,
      zone: r.agro_climatic_zone,
    }));

    const prompt = `Extract farm-app inputs from the user's sentence. Return ONLY a JSON object, no prose, no code fences.
Keys: crop, region_id, district, state, stress, season, intent.

Allowed crops: ${JSON.stringify(crops)}
Allowed stress values: ${JSON.stringify(EXTRACT_STRESS)}
Allowed seasons: ${JSON.stringify(EXTRACT_SEASONS)}
Allowed intents: ${JSON.stringify(EXTRACT_INTENTS)}
Regions (choose the closest region_id; use null if the place is not in this list):
${JSON.stringify(regions)}

Rules:
- The sentence may be written in any Indian language. Translate it internally to English before extracting. Do not return the original-language word.
- Match a district, state or well-known local name to a region_id. If only a state is named, choose a plausible region in that state and keep the state. Recognise Indian-language place names such as जोधपुर = Jodhpur, सुंदरबन = Sundarbans / South 24 Parganas, अलाप्पुझा = Alappuzha.
- Recognise local crop words: धान/चावल/బియ్యం/அரிசி/ಅಕ್ಕಿ/അരി/भात/চাল/ଧାନ/ਝੋਨਾ/ચોખા = Rice; बाजरा/కంబు/கம்பு/ಸಜ್ಜೆ/ബജ്റ/बाजरी/বাজরা/ବାଜରା/ਬਾਜਰਾ/બાજરી = Millet; गेहूं/గోధుమ/கோதுமை/ಗೋಧಿ/ഗോതമ്പ്/गहू/গম/ଗହମ/ਕਣਕ/ઘઉં = Wheat; दाल/పప్పు/பருப்பு/ಬೇಳೆ/पulse = Pulse.
- Recognise stress words: नमकीन/खारा/salty/లవణం/உப்பு/ಉಪ್ಪು/ഉപ്പ്/मीठा पानी/লবণাক্ত/ଲୁଣି/ਲੂਣਾ/ખારું = salinity; सूखा/dry/ drought/ drought = drought; बाढ़/बाढ/flood/వరద/வெள்ளம்/ಪ್ರವಾಹ/വെള്ളപ്പൊക്കം/पूर/বন্যা/ବନ୍ୟା/ਹੜ੍ਹ/પૂર = flood; गर्मी/heat/వేడి/வெப்பம்/ಬಿಸಿ/ചൂട്/उष्णता/গরম/ଗରମ/ਗਰਮੀ/ગરમી = heat.
- Use "recommend" for "what seed should I use", "combine" for crossing or pairing seeds, "explain" for general questions.
- Use null for anything the user did not say. Never invent a place, crop, stress or season.
- Do not add any keys other than the seven above.

User sentence (language: ${normalizeLanguage(req.body?.language)}):
${transcript}`;

    async function callGroq(withJsonMode) {
      return fetch(GROQ_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL,
          temperature: 0,
          max_tokens: 1200,
          ...(withJsonMode ? { response_format: { type: "json_object" } } : {}),
          messages: [
            {
              role: "system",
              content:
                "You extract structured farm inputs. Obey the allowed values exactly. Return valid JSON only.",
            },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(20000),
      });
    }

    let groqResponse = await callGroq(true);
    if (!groqResponse.ok && groqResponse.status === 400) {
      groqResponse = await callGroq(false);
    }
    if (!groqResponse.ok) {
      const data = await groqResponse.json().catch(() => ({}));
      const message =
        groqResponse.status === 401
          ? "Groq rejected the API key. Update GROQ_API_KEY in backend/.env and restart the server."
          : data?.error?.message || "Could not extract inputs from the transcript.";
      return res.status(groqResponse.status).json({ error: message });
    }

    const data = await groqResponse.json();
    let raw = data.choices?.[0]?.message?.content || "";
    raw = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
    if (!raw.startsWith("{")) {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) raw = match[0];
    }

    let parsed = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      return res.status(502).json({ error: "The model did not return valid input JSON. Please try again." });
    }

    const crop = crops.includes(parsed.crop) ? parsed.crop : null;
    const stress = EXTRACT_STRESS.includes(parsed.stress) ? parsed.stress : null;
    const season = EXTRACT_SEASONS.includes(parsed.season) ? parsed.season : null;
    const intent = EXTRACT_INTENTS.includes(parsed.intent) ? parsed.intent : null;

    let region = regions.find((r) => r.id === parsed.region_id) || null;
    if (!region && parsed.district) {
      const district = String(parsed.district).toLowerCase();
      region = regions.find((r) => r.district.toLowerCase().includes(district)) || null;
    }
    if (!region && parsed.state) {
      const state = String(parsed.state).toLowerCase();
      region = regions.find((r) => r.state.toLowerCase() === state) || null;
    }

    res.json({
      extracted: {
        crop,
        region_id: region?.id || null,
        district: region?.district || parsed.district || null,
        state: region?.state || parsed.state || null,
        stress,
        season,
        intent,
      },
    });
  } catch (err) {
    const message =
      err.name === "TimeoutError"
        ? "Voice input extraction timed out. Please try again."
        : err.message || "Could not extract inputs.";
    res.status(500).json({ error: message });
  }
});

app.get("/api/varieties", async (_req, res) => {
  try {
    res.json(await readJson("varieties.json"));
  } catch (err) {
    res.status(500).json({ error: `Could not read varieties: ${err.message}` });
  }
});

app.get("/api/regions", async (_req, res) => {
  try {
    res.json(await readJson("regions.json"));
  } catch (err) {
    res.status(500).json({ error: `Could not read regions: ${err.message}` });
  }
});

/* ------------------------------------------------------------------ */
/* Community contributions                                             */
/* ------------------------------------------------------------------ */

app.get("/api/contributions", async (_req, res) => {
  if (!existsSync(CONTRIBUTIONS_FILE)) return res.json({ contributions: [] });
  try {
    res.json(JSON.parse(await readFile(CONTRIBUTIONS_FILE, "utf8")));
  } catch (err) {
    res.status(500).json({ error: `Could not read contributions: ${err.message}` });
  }
});

app.post("/api/contributions", async (req, res) => {
  const required = ["varietyName", "crop", "state", "contributor"];
  const missing = required.filter((key) => !String(req.body?.[key] || "").trim());
  if (missing.length) {
    return res.status(400).json({ error: `Missing fields: ${missing.join(", ")}` });
  }

  const record = {
    id: `c-${Date.now()}`,
    submittedAt: new Date().toISOString(),
    reviewStatus: "Community submitted, unverified",
    ...req.body,
    status: "Community submitted, unverified",
  };

  try {
    let store = { contributions: [] };
    if (existsSync(CONTRIBUTIONS_FILE)) {
      store = JSON.parse(await readFile(CONTRIBUTIONS_FILE, "utf8"));
      if (!Array.isArray(store.contributions)) store = { contributions: [] };
    }
    store.contributions.push(record);
    await writeFile(CONTRIBUTIONS_FILE, JSON.stringify(store, null, 2), "utf8");
    res.status(201).json({ contribution: record });
  } catch (err) {
    res.status(500).json({ error: `Could not store contribution: ${err.message}` });
  }
});

await ensureDemoUser();

app.listen(PORT, () => {
  console.log(`AI-SeedIndia API on http://localhost:${PORT}`);
  if (!process.env.GROQ_API_KEY) {
    console.warn("GROQ_API_KEY is not set; /api/groq will return 500 until it is.");
  }
});
