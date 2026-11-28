import { useRef, useState } from "react";
import { BookMarked, BrainCircuit, Send, Sparkles } from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Note from "../components/ui/Note";
import { ErrorState } from "../components/ui/PageState";
import { api } from "../api/client";
import "./AIAssistant.css";

const STARTERS = [
  "Which rice varieties tolerate salinity?",
  "Show drought-tolerant millets for Rajasthan.",
  "What soils suit Pokkali?",
  "Which stress traits are least documented?",
];

const GREETING = {
  role: "assistant",
  text: "Namaste. Ask about a crop, a state or a climate stress. I answer only from the curated variety and region records, and I will say when the dataset has no record instead of guessing.",
  sources: [],
  seeds: [],
  followUps: [],
};

export default function AIAssistant() {
  const [messages, setMessages] = useState([GREETING]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const messagesRef = useRef(null);

  const ask = async (text) => {
    const cleaned = (text ?? question).trim();
    if (!cleaned || loading) return;

    setMessages((previous) => [...previous, { role: "user", text: cleaned }]);
    setQuestion("");
    setLoading(true);
    setError(null);

    try {
      const response = await api.ask({ question: cleaned });
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: response.answer,
          sources: response.sources,
          seeds: response.seeds,
          followUps: response.follow_ups,
        },
      ]);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        const node = messagesRef.current;
        if (node) node.scrollTop = node.scrollHeight;
      });
    }
  };

  return (
    <div className="page assistant-page">
      <PageHeader
        eyebrow="Grounded retrieval"
        title="Seed evidence assistant"
        description="A question-answering layer over the same variety and district records used elsewhere in the workspace. Every answer cites the records it drew on."
        actions={
          <Badge tone="brand" dot>
            Dataset-grounded
          </Badge>
        }
      />

      <div className="assistant-layout">
        <Panel className="assistant-panel">
          <div className="assistant-messages" ref={messagesRef}>
            {messages.map((message, index) => (
              <div key={index} className={`message-row ${message.role}`}>
                <span className="message-avatar">
                  {message.role === "assistant" ? <BrainCircuit size={16} /> : "you"}
                </span>
                <div className="message-bubble">
                  <span className="message-role">
                    {message.role === "assistant" ? "Seed intelligence" : "You"}
                  </span>
                  <p>{message.text}</p>

                  {message.seeds?.length > 0 && (
                    <div className="message-seeds">
                      {message.seeds.map((seed) => (
                        <div className="message-seed" key={seed.id}>
                          <strong>{seed.name}</strong>
                          <span>
                            {seed.crop} · {seed.state} · evidence{" "}
                            {seed.evidence_confidence}/100
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {message.sources?.length > 0 && (
                    <div className="message-sources">
                      <BookMarked size={13} />
                      <span>{message.sources.join(" · ")}</span>
                    </div>
                  )}

                  {message.followUps?.length > 0 && (
                    <div className="message-followups">
                      {message.followUps.map((item) => (
                        <button type="button" key={item} onClick={() => ask(item)}>
                          {item}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="message-row assistant">
                <span className="message-avatar">
                  <BrainCircuit size={16} />
                </span>
                <div className="message-bubble">
                  <span className="message-role">Seed intelligence</span>
                  <p className="typing">Searching variety records…</p>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="assistant-error">
              <ErrorState message={error} />
            </div>
          )}

          <form
            className="assistant-input"
            onSubmit={(event) => {
              event.preventDefault();
              ask();
            }}
          >
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask about a variety, district or stress trait…"
              aria-label="Ask the assistant"
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !question.trim()}
            >
              <Send size={15} /> Ask
            </button>
          </form>
        </Panel>

        <aside className="assistant-aside">
          <Panel
            title="Try a question"
            description="Starter prompts that map to the available records."
            icon={Sparkles}
          >
            <div className="starter-list">
              {STARTERS.map((item) => (
                <button
                  type="button"
                  key={item}
                  onClick={() => ask(item)}
                  disabled={loading}
                >
                  {item}
                </button>
              ))}
            </div>
          </Panel>

          <Note title="What this assistant will not do">
            It does not predict yields, diagnose a crop disease, or recommend a
            variety that has no record in the dataset. Treat every answer as a pointer
            to a source, not as agronomic advice.
          </Note>
        </aside>
      </div>
    </div>
  );
}
