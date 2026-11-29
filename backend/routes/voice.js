// Agro Voice backend.
// Text generation and speech-to-text run through Groq with the server-side key.
// Speech synthesis uses Groq TTS when it supports the language, otherwise the
// response tells the browser to use its installed voice.
import express from "express";
import { readDb, updateDb } from "../lib/store.js";

const router = express.Router();
const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_STT_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_TTS_URL = "https://api.groq.com/openai/v1/audio/speech";

const LANGUAGE_NAMES = {
  en: "simple Indian English",
  hi: "simple Hindi (Devanagari)",
  te: "simple Telugu",
  ta: "simple Tamil",
  kn: "simple Kannada",
  ml: "simple Malayalam",
  mr: "simple Marathi",
  bn: "simple Bengali",
  or: "simple Odia",
  pa: "simple Punjabi (Gurmukhi)",
  gu: "simple Gujarati",
};

function normalizeLanguage(value) {
  const code = String(value || "en").toLowerCase().split("-")[0];
  return LANGUAGE_NAMES[code] ? code : "en";
}

// The assistant is called Agro Voice everywhere in the app, including this
// server-side prompt and the JSON this route returns to the browser.
const AGRO_VOICE = "Agro Voice";

const VOICE_SYSTEM = `You are Agro Voice, the agricultural assistant inside AI-SeedIndia.
You help small and marginal farmers in India with seeds, crop choice, intercropping, residue management, soil and climate questions.
Rules you must never break:
1. Answer in the language requested by the user.
2. Be practical and brief: under 120 words, short sentences, at most three points.
3. Never invent yields, prices, subsidies, scheme amounts, variety names, pesticide doses or statistics.
4. When a fact depends on local conditions, say what the farmer should check at the Krishi Vigyan Kendra or with an extension officer.
5. For medical, legal or financial questions, say you cannot advise and point to the appropriate professional.
6. If the user asks about a specific pesticide or fertiliser dose, do not guess; tell them to follow the product label and local recommendation.
7. Never claim a recommendation is guaranteed. State the main limitation or missing information.`;

function cleanForSpeech(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_#>|]/g, " ")
    .replace(/^\s*[-•]\s*/gm, ". ")
    .replace(/\s+/g, " ")
    .trim();
}

function recordTurn(entry) {
  updateDb((db) => {
    db.voiceHistory.push(entry);
    if (db.voiceHistory.length > 400) db.voiceHistory = db.voiceHistory.slice(-400);
  }).catch(() => {});
}

router.post("/chat", async (req, res) => {
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) {
    return res.status(500).json({ error: "GROQ_API_KEY or GROQ_MODEL is missing on the server." });
  }
  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const question = String(req.body?.question || "").trim();
  const language = normalizeLanguage(req.body?.language);
  const history = messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
    .slice(-10)
    .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

  if (!question && !history.some((m) => m.role === "user")) {
    return res.status(400).json({ error: "Ask a question by voice or text." });
  }

  const contextNote = req.body?.farmContext
    ? `\nFarmer context supplied by the app: ${JSON.stringify(req.body.farmContext).slice(0, 1500)}`
    : "";

  try {
    const response = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL,
        temperature: 0.3,
        max_tokens: 1200,
        messages: [
          { role: "system", content: `${VOICE_SYSTEM}\nReply in ${LANGUAGE_NAMES[language]}.${contextNote}` },
          ...(history.length ? history : [{ role: "user", content: question }]),
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message =
        response.status === 401
          ? "Groq rejected the API key. Update GROQ_API_KEY in backend/.env and restart."
          : data?.error?.message || "Agro Voice could not get an answer.";
      return res.status(response.status).json({ error: message });
    }

    const answer = data.choices?.[0]?.message?.content?.trim() || "No answer returned.";
    recordTurn({
      id: `v-${Date.now()}`,
      userId: req.user?.id || null,
      language,
      question: question || history.filter((m) => m.role === "user").at(-1)?.content || "",
      answer,
      createdAt: new Date().toISOString(),
      source: "groq",
    });
    // This helper exists for the browser: the app asks Agro Voice for a short
    // clarifying question instead of trying to run the full assistant again.
    const contextForBrowser = req.body?.farmContext
      ? JSON.stringify(req.body.farmContext).slice(0, 1500)
      : "";
    res.json({ answer, language, speakable: cleanForSpeech(answer), source: "groq", agroVoice: AGRO_VOICE, farmContext: contextForBrowser });
  } catch (err) {
    const timeout = err.name === "TimeoutError" || err.name === "AbortError";
    res.status(timeout ? 504 : 502).json({
      error: timeout ? "Agro Voice timed out. Please ask again." : `Agro Voice request failed: ${err.message}`,
    });
  }
});

// When the user speaks a crop name (for example "rice"), Agro Voice answers
// with the soil families where that crop grows and the ICAR seed banks near
// the user's state or district. This keeps the answer on the record, never
// invented yields or recommendations.
router.post("/agro/crop", async (req, res) => {
  if (!process.env.GROQ_API_KEY || !process.env.GROQ_MODEL) {
    return res.status(500).json({ error: "GROQ_API_KEY or GROQ_MODEL is missing on the server." });
  }
  const raw = String(req.body?.crop || "").trim().toLowerCase();
  const language = normalizeLanguage(req.body?.language);
  const { district, state } = req.body || {};
  const stateName = String(state || "").trim();
  const districtName = String(district || "").trim();
  if (!raw) {
    return res.status(400).json({ error: "Send a crop name to ask Agro Voice about soil and seed banks." });
  }

  try {
    const [varietiesFile, regionFile, seedBankData] = await Promise.all([
      readFile(new URL("../../data/varieties.json", import.meta.url), "utf8"),
      readFile(new URL("../../data/regions.json", import.meta.url), "utf8"),
      readFile(new URL("../../data/seed-banks.json", import.meta.url), "utf8"),
    ]);
    const varieties = JSON.parse(varietiesFile).varieties || [];
    const regions = JSON.parse(regionFile).regions || [];
    const seedBanks = JSON.parse(seedBankData).seedBanks || [];

    // Match the crop case-insensitively against the stored crop names.
    const matches = VARIETIES.filter((v) => norm(v.crop) === raw);
    if (!matches.length) {
      return res.json({ crop: raw, matched: [], soils: [], banks: [] });
    }

    const cropVarieties = matches.map((v) => v.id).filter((v, i, a) => a.indexOf(v) === i);
    const soilTraits = new Set();
    VARIETIES.forEach((v) => {
      if (v.crop !== raw) return;
      (v.traits || []).forEach((t) => {
        if (t.evidence_id) soilTraits.add(t.type);
      });
    });

    // Nearest verified seed bank to the selected district/state, then any
    // ICAR seed bank in the same state. Never invent distances.
    let banks = [];
    if (region && Number.isFinite(region.lat) && Number.isFinite(region.lng)) {
      banks = seedBanks
        .map((b) => ({ ...b, distanceKm: haversineKm({ lat: region.lat, lng: region.lng }, b) }))
        .sort((a, b) => (a.distanceKm === null ? 1 : b.distanceKm - a.distanceKm))
        .filter((b) => b.verification === "verified_institution" || b.verification === "listed_unverified")
        .slice(0, 6);
    } else {
      banks = seedBanks
        .filter((b) => stateName && b.state.toLowerCase() === stateName.toLowerCase())
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, 6);
    }

    const context = {
      kind: "crop-soil-banks",
      crop: raw,
      varieties: VARIETIES.filter((v) => v.crop === raw).map((v) => v.name),
      soils: [...soilTraits],
      banks,
      note: `The nearest ICAR seed bank to ${districtName || stateName || "your district"} is shown when the app knows a place. Seed categories come from the bank's public page, not from a site visit.",
    };

    const groqResponse = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL,
        temperature: 0.2,
        max_tokens: 1200,
        messages: [
          {
            role: "system",
            content: `${VOICE_SYSTEM}
You are Agro Voice, the agricultural assistant inside AI-SeedIndia.
When a farmer says a crop name, answer in ${LANGUAGE_NAMES[language]}.
1. List the soil families where the crop is recorded, using the traits in the variety register. Do not invent a tolerance level.
2. Say which of those soils the crop grows in, and what is missing from the record.
3. Give the nearest ICAR seed banks within the user's state or near the selected district. Use the bank data exactly as stored.
4. State the main limitation or missing information. Do not invent yields, prices, schemes or variety facts.`,
          },
          { role: "user", content: JSON.stringify(context) },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });

    const data = await groqResponse.json().catch(() => ({}));
    if (!groqResponse.ok) {
      const message =
        groqResponse.status === 401
          ? "Groq rejected the API key. Update GROQ_API_KEY in backend/.env and restart."
          : data?.error?.message || "Agro Voice could not get an answer.";
      return res.status(groqResponse.status).json({ error: message });
    }

    const answer = data.choices?.[0]?.message?.content?.trim() || "No answer returned.";
    res.json({
      crop: raw,
      soils: [...soilTraits],
      banks: banks.map((b) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        city: b.city,
        district: b.district,
        state: b.state,
        lat: b.lat,
        lng: b.lng,
        seedCategories: b.seedCategories,
        verification: b.verification,
        source: b.source,
        distanceKm: b.distanceKm,
      })),
      answer: cleanForSpeech(answer),
      language,
      source: "agro",
    });
  } catch (err) {
    const timeout = err.name === "TimeoutError" || err.name === "AbortError";
    res.status(timeout ? 504 : 502).json({
      error: timeout
        ? "Agro Voice timed out. Please ask again."
        : `Agro Voice request failed: ${err.message}`,
    });
  }
});

router.post(
  "/transcribe",
  express.raw({ type: ["audio/*", "application/octet-stream"], limit: "20mb" }),
  async (req, res) => {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: "GROQ_API_KEY is missing on the server." });
    }
    if (!req.body || !req.body.length) {
      return res.status(400).json({ error: "Send recorded audio in the request body." });
    }
    const mime = req.headers["content-type"] || "audio/webm";
    const extension = mime.includes("wav") ? "wav" : mime.includes("mp4") || mime.includes("m4a") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
    const language = normalizeLanguage(req.body?.language || req.query.language);

    try {
      const form = new FormData();
      form.append("file", new Blob([req.body], { type: mime }), `voice.${extension}`);
      form.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
      form.append("language", language);
      form.append("response_format", "json");

      const response = await fetch(GROQ_STT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: form,
        signal: AbortSignal.timeout(60000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(response.status).json({ error: data?.error?.message || "Transcription failed." });
      }
      res.json({ text: data.text || "", language, source: "groq-whisper" });
    } catch (err) {
      const timeout = err.name === "TimeoutError" || err.name === "AbortError";
      res.status(timeout ? 504 : 502).json({
        error: timeout ? "Transcription timed out." : `Transcription failed: ${err.message}`,
      });
    }
  },
);

router.post("/speak", async (req, res) => {
  const text = cleanForSpeech(req.body?.text).slice(0, 1200);
  const language = normalizeLanguage(req.body?.language);
  if (!text) return res.status(400).json({ error: "Send text to speak." });

  // The browser's installed voice reads the server-cleaned text, because
  // Groq's PlayAI voices only cover English/Arabic (or are not configured).
  // Agro Voice may add crop and location context that the browser knows.
  if (language !== "en" || !process.env.GROQ_API_KEY || !process.env.GROQ_TTS_MODEL) {
    return res.json({
      mode: "browser",
      text,
      language,
      note: "Server TTS is English-only; the device voice reads this text in the selected language."
    });
  }

  try {
    const response = await fetch(GROQ_TTS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_TTS_MODEL,
        voice: process.env.GROQ_TTS_VOICE || "Fritz-PlayAI",
        input: text,
        response_format: "wav",
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      return res.json({ mode: "browser", text, language, note: "Server TTS unavailable; using the device voice." });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader("Content-Type", response.headers.get("content-type") || "audio/wav");
    res.send(buffer);
  } catch {
    res.json({ mode: "browser", text, language, note: "Server TTS unavailable; using the device voice." });
  }
});

router.get("/history", async (req, res) => {
  const db = await readDb();
  const userId = req.user?.id || null;
  const history = db.voiceHistory
    .filter((h) => h.userId === userId)
    .slice(-20)
    .reverse();
  res.json({ history });
});

export default router;


router.post(
  "/transcribe",
  express.raw({ type: ["audio/*", "application/octet-stream"], limit: "20mb" }),
  async (req, res) => {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: "GROQ_API_KEY is missing on the server." });
    }
    if (!req.body || !req.body.length) {
      return res.status(400).json({ error: "Send recorded audio in the request body." });
    }
    const mime = req.headers["content-type"] || "audio/webm";
    const extension = mime.includes("wav") ? "wav" : mime.includes("mp4") || mime.includes("m4a") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
    const language = normalizeLanguage(req.body?.language || req.query.language);

    try {
      const form = new FormData();
      form.append("file", new Blob([req.body], { type: mime }), `voice.${extension}`);
      form.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
      form.append("language", language);
      form.append("response_format", "json");

      const response = await fetch(GROQ_STT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: form,
        signal: AbortSignal.timeout(60000),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return res.status(response.status).json({ error: data?.error?.message || "Transcription failed." });
      }
      res.json({ text: data.text || "", language, source: "groq-whisper" });
    } catch (err) {
      const timeout = err.name === "TimeoutError" || err.name === "AbortError";
      res.status(timeout ? 504 : 502).json({
        error: timeout ? "Transcription timed out." : `Transcription failed: ${err.message}`,
      });
    }
  },
);

router.post("/speak", async (req, res) => {
  const text = cleanForSpeech(req.body?.text).slice(0, 1200);
  const language = normalizeLanguage(req.body?.language);
  if (!text) return res.status(400).json({ error: "Send text to speak." });

  // The browser's installed voice reads the server-cleaned text, because
  // Groq's PlayAI voices only cover English/Arabic (or are not configured).
  // Agro Voice may add crop and location context that the browser knows.
  if (language !== "en" || !process.env.GROQ_API_KEY || !process.env.GROQ_TTS_MODEL) {
    return res.json({
      mode: "browser",
      text,
      language,
      note:
        language !== "en"
          ? "Server TTS is English-only; the device voice reads this text in the selected language."
          : "Server TTS is not configured; the device voice reads this text.",
    });
  }

  try {
    const response = await fetch(GROQ_TTS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_TTS_MODEL,
        voice: process.env.GROQ_TTS_VOICE || "Fritz-PlayAI",
        input: text,
        response_format: "wav",
      }),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      return res.json({ mode: "browser", text, language, note: "Server TTS unavailable; using the device voice." });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    res.setHeader("Content-Type", response.headers.get("content-type") || "audio/wav");
    res.setHeader("Cache-Control", "no-store");
    res.send(buffer);
  } catch {
    res.json({ mode: "browser", text, language, note: "Server TTS unavailable; using the device voice." });
  }
});

router.get("/history", async (req, res) => {
  const db = await readDb();
  const userId = req.user?.id || null;
  const history = db.voiceHistory
    .filter((h) => h.userId === userId)
    .slice(-20)
    .reverse();
  res.json({ history });
});

export default router;
