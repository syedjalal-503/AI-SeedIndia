export default function Panel({
  title,
  description,
  icon: Icon,
  action,
  children,
  className = "",
  variant,
}) {
  return (
    <section
      className={`panel ${variant === "sunken" ? "panel--sunken" : ""} ${className}`}
    >
      {(title || action) && (
        <div className="panel-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {action}
            {Icon && (
              <span className="panel-icon">
                <Icon size={19} />
              </span>
            )}
          </div>
        </div>
      )}
      {children}
    </section>
  );
}
