/**
 * Client for the AI-SeedIndia backend. The Groq API key never reaches this file.
 */

/**
 * Stream an answer from /api/groq.
 * Returns the full text once the stream ends. Calls onDelta for each chunk.
 */
export async function streamAdvisor({ messages, context, language = "en", signal, onDelta }) {
  const res = await fetch("/api/groq", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages, context, language, stream: true }),
    signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Advisor request failed (${res.status}).`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("text/event-stream")) {
    const data = await res.json().catch(() => ({}));
    const answer = data.answer || "No answer returned.";
    onDelta?.(answer);
    return answer;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const parsed = JSON.parse(payload);
        if (parsed.error) throw new Error(parsed.error);
        if (parsed.delta) {
          full += parsed.delta;
          onDelta?.(parsed.delta, full);
        }
      } catch (err) {
        if (err.message && !err.message.includes("JSON")) throw err;
      }
    }
  }
  return full;
}

/** Legacy non-stream call kept for older components. */
export async function askGroq(payload) {
  const res = await fetch("/api/groq", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, stream: false }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data.answer;
}

export async function extractVoiceInput({ transcript, language = "en" }) {
  const res = await fetch("/api/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript, language }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not understand that. Please try again or type it.");
  return data.extracted || {};
}

export async function listContributions() {
  const res = await fetch("/api/contributions");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load contributions.");
  return Array.isArray(data.contributions) ? data.contributions : [];
}

export async function saveContribution(record) {
  const res = await fetch("/api/contributions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not submit contribution.");
  return data.contribution;
}
