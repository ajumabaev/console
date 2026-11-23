/**
 * Fixed center marker — white dot + accent ring, thin stem (tip at SVG bottom).
 */
export function DeliveryMapPin({ className }: { className?: string }) {
  const accent = "var(--gold, #2563eb)";
  return (
    <svg
      viewBox="0 0 40 56"
      width={40}
      height={56}
      className={className}
      aria-hidden
    >
      <circle
        cx={20}
        cy={13}
        r={5}
        fill="#ffffff"
        stroke={accent}
        strokeWidth={3.5}
      />
      <rect
        x={18.5}
        y={20}
        width={3}
        height={34}
        rx={1.5}
        fill={accent}
      />
    </svg>
  );
}