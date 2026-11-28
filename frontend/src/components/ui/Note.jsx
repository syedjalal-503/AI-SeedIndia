import { Info, TriangleAlert } from "lucide-react";

export default function Note({ title, children, tone = "info", icon }) {
  const Icon = icon || (tone === "warn" ? TriangleAlert : Info);
  return (
    <div className={`note ${tone === "warn" ? "note--warn" : ""}`}>
      <Icon size={18} />
      <div>
        {title && <strong>{title}</strong>}
        <p>{children}</p>
      </div>
    </div>
  );
}
