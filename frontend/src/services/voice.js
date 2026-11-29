/**
 * Agro Voice helpers.
 *
 * Speech recognition and synthesis stay in the browser. The app only sends the
 * resulting transcript to the backend for structured input extraction and to
 * Agro Voice, which is now the shared agricultural voice assistant for seed
 * choice, soil fit and seed-bank direction.
 */
export const VOICE_LANGUAGES = [
  { code: "en-IN", groq: "en", label: "English", native: "English" },
  { code: "hi-IN", groq: "hi", label: "Hindi", native: "हिंदी" },
  { code: "te-IN", groq: "te", label: "Telugu", native: "తెలుగు" },
  { code: "ta-IN", groq: "ta", label: "Tamil", native: "தமிழ்" },
  { code: "kn-IN", groq: "kn", label: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml-IN", groq: "ml", label: "Malayalam", native: "മലയാളം" },
  { code: "mr-IN", groq: "mr", label: "Marathi", native: "मराठी" },
  { code: "bn-IN", groq: "bn", label: "Bengali", native: "বাংলা" },
  { code: "or-IN", groq: "or", label: "Odia", native: "ଓଡ଼ିଆ" },
  { code: "pa-IN", groq: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "gu-IN", groq: "gu", label: "Gujarati", native: "ગુજરાતી" },
];

export function getVoiceLanguage(code) {
  return VOICE_LANGUAGES.find((item) => item.code === code) || VOICE_LANGUAGES[0];
}

export function speechRecognitionSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function speechSynthesisSupported() {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function createRecognition(languageCode) {
  if (!speechRecognitionSupported()) return null;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new Recognition();
  recognition.lang = languageCode;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  return recognition;
}

export function voiceAvailableFor(languageCode) {
  if (!speechSynthesisSupported()) return false;
  const prefix = languageCode.split("-")[0].toLowerCase();
  return window.speechSynthesis
    .getVoices()
    .some((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

/**\n * Agro Voice speaks only short, spoken answers. Call this on anything you\n * would otherwise send to a screen reader or a speaker.\n */
export function cleanForSpeech(text) {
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

export function trimToWords(text, maxWords) {
  const clean = cleanForSpeech(text);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return clean;
  const clipped = words.slice(0, maxWords).join(" ");
  const lastStop = Math.max(clipped.lastIndexOf("."), clipped.lastIndexOf("?"), clipped.lastIndexOf("!"));
  if (lastStop > clipped.length * 0.55) return clipped.slice(0, lastStop + 1);
  return `${clipped}.`;
}

export function stopSpeaking() {
  if (!speechSynthesisSupported()) return;
  window.speechSynthesis.cancel();
}

/**
 * Speak a short answer and call onEnd when speech finishes.
 * Returns false when the browser has no synthesis support.
 */
export function speakText(text, languageCode, { onEnd, onError, rate = 0.95 } = {}) {
  if (!speechSynthesisSupported()) return false;
  const cleaned = cleanForSpeech(text);
  if (!cleaned) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(cleaned);
  utterance.lang = languageCode;
  utterance.rate = rate;
  utterance.pitch = 1;
  const prefix = languageCode.split("-")[0].toLowerCase();
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((item) => item.lang.toLowerCase() === languageCode.toLowerCase()) ||
    voices.find((item) => item.lang.toLowerCase().startsWith(prefix));
  if (voice) utterance.voice = voice;
  utterance.onend = () => onEnd?.();
  utterance.onerror = (event) => onError?.(event);
  window.speechSynthesis.speak(utterance);
  return true;
}
