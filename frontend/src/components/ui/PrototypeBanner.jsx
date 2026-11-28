import { AlertTriangle } from "lucide-react";

/**
 * Visible until real, sourced records replace the prototype placeholders.
 * Kept at the top of every page on purpose.
 */
export default function PrototypeBanner({ compact = false }) {
  return (
    <div className="prototype-banner" role="note">
      <AlertTriangle size={17} aria-hidden="true" />
      <div>
        <strong>Prototype data: verify before use.</strong>{" "}
        {compact
          ? "Trait and climate records are placeholders."
          : "Variety traits, evidence and region climate values are incomplete placeholders. Every recommendation shows what is missing — check NBPGR, PPV&FRA, ICAR or a local agricultural university before acting."}
      </div>
    </div>
  );
}
