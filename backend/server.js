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

const app = express();
const PORT = Number(process.env.PORT || 8787);
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

// Resolve the repo-level /data folder regardless of the launch directory.
const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(here, "..", "data");
const CONTRIBUTIONS_FILE = path.join(DATA_DIR, "contributions.json");

app.use(cors({ origin: true }));
app.use(express.json({ limit: "1mb" }));

/* ------------------------------------------------------------------ */
/* Prompts                                                             */
/* ------------------------------------------------------------------ */

const GUARDRAILS = `You are the AI-SeedIndia Seed Advisor inside a biodiversity prototype for traditional Indian crop varieties.
Rules you must never break:
1. Use ONLY the context data supplied in this conversation. It is prototype data and may be unverified.
2. Never invent traits, tolerance levels, yields, genetics, dates, citations, URLs or statistics.
3. If something is not in the context, answer exactly "Not in the data." and say what record would be needed.
4. Do not make a climate suitability guarantee. Region climate values are estimates unless the context says otherwise.
5. Mention the evidence strength and at least one data gap when discussing a recommendation.
6. Keep the answer under 150 words. Plain language, short sentences, at most 4 bullet points.
7. Never give medical, legal or financial advice. Do not tell a farmer to replace a crop without local extension advice.`;

const languageRule = (language) =>
  language === "hi"
    ? "Answer in simple Hindi (Devanagari). Keep variety names in Latin script when that is how they are stored."
    : "Answer in simple Indian English.";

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
  const language = body.language === "hi" ? "hi" : "en";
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
        max_tokens: 500,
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

app.listen(PORT, () => {
  console.log(`AI-SeedIndia API on http://localhost:${PORT}`);
  if (!process.env.GROQ_API_KEY) {
    console.warn("GROQ_API_KEY is not set; /api/groq will return 500 until it is.");
  }
});
