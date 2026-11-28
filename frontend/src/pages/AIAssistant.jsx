import { useState } from "react";
import "./AIAssistant.css";

const starterQuestions = [
  "Suggest traditional seeds to explore for drought-prone regions.",
  "What traditional rice varieties are documented in Kerala?",
  "How can climate change affect seed selection?",
  "Why is evidence important in seed recommendations?",
];

function getResponse(question) {
  const q = question.toLowerCase();

  if (q.includes("drought")) {
    return "For drought-prone regions, explore documented traditional varieties and compare their verified water-stress traits with local soil and rainfall conditions. I don't yet have enough verified regional seed data to recommend a specific variety. Check the seed explorer and official ICAR or NBPGR records before making a decision.";
  }

  if (q.includes("kerala") || q.includes("rice")) {
    return "The prototype seed explorer currently includes Kalanamak, Navara, Pokkali and Mapillai Samba as starter records. Navara and Pokkali are listed under Kerala. These records still need source verification, so this is not a confirmed suitability recommendation.";
  }

  if (q.includes("climate") || q.includes("heat") || q.includes("flood")) {
    return "Climate-related seed selection should consider the type and duration of stress, local rainfall patterns, temperature, soil characteristics and crop season. The current climate map uses illustrative demo locations, not live climate observations.";
  }

  if (q.includes("evidence") || q.includes("recommend")) {
    return "A reliable seed recommendation should show two separate measures: suitability, which estimates how well a seed matches the selected conditions, and evidence confidence, which indicates how well the supporting traits and sources are documented. Missing evidence should be clearly reported rather than treated as a positive score.";
  }

  return "I can help explore traditional seeds, climate risks, soil conditions and seed evidence. Please mention your state, district, crop and climate stress so I can give a more relevant answer. The current assistant uses prototype responses and does not replace agricultural expert advice.";
}

export default function AIAssistant() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Namaste! I'm the AI-SeedIndia Assistant. Ask me about traditional seeds, climate risks, soil conditions or seed recommendations.",
    },
  ]);

  const [question, setQuestion] = useState("");

  function sendMessage(text = question) {
    const cleaned = text.trim();
    if (!cleaned) return;

    const reply = getResponse(cleaned);

    setMessages((previous) => [
      ...previous,
      { role: "user", text: cleaned },
      { role: "assistant", text: reply },
    ]);

    setQuestion("");
  }

  return (
    <div className="assistant-page">
      <div className="assistant-heading">
        <div>
          <h1>AI Agriculture Assistant</h1>
          <p>Explore traditional seeds and climate-smart agriculture.</p>
        </div>
        <span className="assistant-status">● Prototype</span>
      </div>

      <div className="assistant-chat">
        <div className="assistant-messages">
          {messages.map((message, index) => (
            <div key={index} className={`message-row ${message.role}`}>
              <div className="message-avatar">
                {message.role === "assistant" ? "🌱" : "👤"}
              </div>
              <div className="message-bubble">
                <span className="message-role">
                  {message.role === "assistant" ? "AI-SeedIndia" : "You"}
                </span>
                <p>{message.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="assistant-suggestions">
          <p>Try asking:</p>
          <div className="suggestion-list">
            {starterQuestions.map((item) => (
              <button key={item} onClick={() => sendMessage(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <form
          className="assistant-input-area"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage();
          }}
        >
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about seeds, soil or climate..."
          />
          <button type="submit" disabled={!question.trim()}>
            Send ↑
          </button>
        </form>
        <p className="assistant-disclaimer">
          Prototype assistant · Responses are illustrative, not verified
          agricultural advice.
        </p>
      </div>
    </div>
  );
}
