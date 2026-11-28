// Tiny backend that keeps your Groq key off the browser.
// Run:  npm i express   then   node --env-file=.env server.js
import express from "express";

const app = express();
app.use(express.json());

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile"; // check console.groq.com for current model names

const SYSTEM_PROMPT = `You are an assistant inside a plant breeding prototype for traditional Indian rice varieties.
Use ONLY the data you are given about the two parents and the stored outcome.
That data is unverified prototype data. Never invent traits, yields, genetics, dates or sources.
If something is not in the data, say you don't know and suggest what to check (e.g. flowering time, a trial plot, a local agricultural university).
Keep answers short: under 150 words, plain language, small bullet points allowed.`;

app.post("/api/groq", async (req, res) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ error: "GROQ_API_KEY is missing on the server." });
    }
    const { parentA, parentB, goal, outcome, question } = req.body || {};
    if (!parentA || !parentB || !outcome) {
      return res.status(400).json({ error: "Missing parents or outcome." });
    }

    const userMessage = `Cross: ${parentA.name} (female) x ${parentB.name} (male)
Parent A: ${JSON.stringify(parentA)}
Parent B: ${JSON.stringify(parentB)}
Breeder's goal: ${goal}
Stored outcome: ${JSON.stringify(outcome)}
Question: ${question || "Explain this cross and what I should check before doing it."}`;

    const r = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
      }),
    });

    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({ error: data?.error?.message || "Groq request failed." });
    }
    res.json({ answer: data.choices?.[0]?.message?.content?.trim() || "No answer returned." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(8787, () => console.log("Groq proxy on http://localhost:8787")); 