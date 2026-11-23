/** Fixed center map marker — classic red pushpin (tip at SVG bottom). */
export function DeliveryMapPin({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 56 72"
      width={56}
      height={72}
      className={className}
      aria-hidden
    >
      <ellipse cx="28" cy="68" rx="10" ry="3.5" fill="#c4c4c4" opacity={0.85} />
      <rect x="25.5" y="30" width="5" height="32" rx="2.5" fill="#b0b4bc" />
      <rect x="26.5" y="30" width="2" height="30" rx="1" fill="#d8dce2" opacity={0.9} />
      <circle cx="28" cy="22" r="17" fill="#e53935" />
      <ellipse cx="21" cy="15" rx="7" ry="5.5" fill="#ff8a80" opacity={0.55} />
      <circle cx="28" cy="22" r="17" fill="none" stroke="#c62828" strokeWidth={0.5} opacity={0.35} />
    </svg>
  );
}