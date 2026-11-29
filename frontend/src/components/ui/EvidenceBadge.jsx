import { ShieldCheck, ShieldAlert, ShieldQuestion } from "lucide-react";

const CONFIG = {
  High: { className: "badge-high", Icon: ShieldCheck, label: "High evidence" },
  Medium: { className: "badge-medium", Icon: ShieldAlert, label: "Medium evidence" },
  Low: { className: "badge-low", Icon: ShieldQuestion, label: "Low evidence" },
};

/** The evidence-strength badge that must be visible on every screen. */
export default function EvidenceBadge({ level = "Low", showLabel = true }) {
  const config = CONFIG[level] || CONFIG.Low;
  const { Icon } = config;
  return (
    <span className={`badge ${config.className}`} title="Based on the attached source records, not on field performance">
      <Icon size={12} aria-hidden="true" />
      {showLabel ? config.label : level}
    </span>
  );
}
