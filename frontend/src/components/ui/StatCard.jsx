import TiltCard from "./TiltCard";

export default function StatCard({ icon: Icon, label, value, detail, tone = "brand" }) {
  return (
    <TiltCard className={`stat-card stat-card--${tone}`} intensity={5}>
      <div className="stat-card__top">
        <span>{label}</span>
        {Icon && (
          <span className="stat-card__icon">
            <Icon size={18} />
          </span>
        )}
      </div>
      <strong className="stat-card__value">{value}</strong>
      {detail && <p className="stat-card__detail">{detail}</p>}
      <span className="stat-card__glow" aria-hidden="true" />
    </TiltCard>
  );
}
