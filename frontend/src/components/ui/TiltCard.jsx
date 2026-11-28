import { useRef } from "react";

/**
 * Wraps children in a card that tilts in 3D toward the pointer.
 * Pure CSS transforms, so it stays cheap and works without extra deps.
 */
export default function TiltCard({
  children,
  className = "",
  intensity = 6,
  as: Tag = "div",
  ...rest
}) {
  const ref = useRef(null);

  const handleMove = (event) => {
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty("--ry", `${x * intensity}deg`);
    node.style.setProperty("--rx", `${-y * intensity}deg`);
    node.style.setProperty("--lift", "-4px");
  };

  const reset = () => {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty("--ry", "0deg");
    node.style.setProperty("--rx", "0deg");
    node.style.setProperty("--lift", "0px");
  };

  return (
    <Tag
      ref={ref}
      className={`tilt ${className}`}
      onPointerMove={handleMove}
      onPointerLeave={reset}
      {...rest}
    >
      {children}
    </Tag>
  );
}
