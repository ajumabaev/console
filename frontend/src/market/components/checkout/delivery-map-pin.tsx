/**
 * Fixed center marker — white dot + accent ring, thin stem (tip at SVG bottom).
 */
export function DeliveryMapPin({ className }: { className?: string }) {
  const accent = "var(--gold, #2563eb)";
  return (
    <svg
      viewBox="0 0 44 58"
      width={44}
      height={58}
      className={className}
      aria-hidden
    >
      <circle
        cx={22}
        cy={14}
        r={6.5}
        fill="#ffffff"
        stroke={accent}
        strokeWidth={2.25}
      />
      <rect
        x={20.25}
        y={22}
        width={3.5}
        height={34}
        rx={1.75}
        fill={accent}
      />
    </svg>
  );
}