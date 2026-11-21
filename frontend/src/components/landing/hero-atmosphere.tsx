/** Decorative hero void + blue beam / orbital rim — SVG only, no content. */
export function HeroAtmosphere({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1440 900"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="ha-void" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--ha-void-0)" />
          <stop offset="55%" stopColor="var(--ha-void-1)" />
          <stop offset="100%" stopColor="var(--ha-void-2)" />
        </linearGradient>
        <radialGradient
          id="ha-violet"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(180 120) rotate(28) scale(720 520)"
        >
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="var(--ha-glow-a)" />
          <stop offset="45%" stopColor="#1E3A8A" stopOpacity="var(--ha-glow-b)" />
          <stop offset="100%" stopColor="var(--ha-void-1)" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="ha-beam"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(1120 280) rotate(118) scale(780 420)"
        >
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="var(--ha-beam-a)" />
          <stop offset="28%" stopColor="#2563EB" stopOpacity="var(--ha-beam-b)" />
          <stop offset="62%" stopColor="#1D4ED8" stopOpacity="var(--ha-beam-c)" />
          <stop offset="100%" stopColor="var(--ha-void-1)" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="ha-halo"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(1080 430) scale(340 460)"
        >
          <stop offset="0%" stopColor="#93C5FD" stopOpacity="var(--ha-halo-a)" />
          <stop offset="40%" stopColor="#2563EB" stopOpacity="var(--ha-halo-b)" />
          <stop offset="100%" stopColor="var(--ha-void-1)" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="ha-mist"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(220 780) scale(560 280)"
        >
          <stop offset="0%" stopColor="#3B82F6" stopOpacity="var(--ha-mist-a)" />
          <stop offset="55%" stopColor="#1E40AF" stopOpacity="var(--ha-mist-b)" />
          <stop offset="100%" stopColor="var(--ha-void-1)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ha-orbit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#93C5FD" stopOpacity="0" />
          <stop offset="18%" stopColor="#60A5FA" stopOpacity="0.85" />
          <stop offset="48%" stopColor="#3B82F6" stopOpacity="1" />
          <stop offset="78%" stopColor="#2563EB" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0" />
        </linearGradient>
        <filter
          id="ha-soft"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="28" />
        </filter>
        <filter
          id="ha-soft-sm"
          x="-20%"
          y="-20%"
          width="140%"
          height="140%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="14" />
        </filter>
        <filter
          id="ha-orbit-blur"
          x="-10%"
          y="-40%"
          width="120%"
          height="180%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      <rect width="1440" height="900" fill="url(#ha-void)" />
      <rect width="1440" height="900" fill="url(#ha-violet)" />
      <ellipse
        cx="1120"
        cy="300"
        rx="520"
        ry="300"
        fill="url(#ha-beam)"
        filter="url(#ha-soft)"
        opacity="0.95"
      />
      <ellipse
        cx="1080"
        cy="430"
        rx="280"
        ry="380"
        fill="url(#ha-halo)"
        filter="url(#ha-soft-sm)"
      />
      <ellipse
        cx="240"
        cy="790"
        rx="480"
        ry="220"
        fill="url(#ha-mist)"
        filter="url(#ha-soft)"
      />
      <path
        d="M-40 720 C 180 620, 420 760, 620 820 C 780 860, 920 870, 1100 840"
        stroke="url(#ha-orbit)"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        filter="url(#ha-orbit-blur)"
        opacity="0.95"
      />
      <path
        d="M-40 728 C 180 628, 420 768, 620 828 C 780 868, 920 878, 1100 848"
        stroke="#60A5FA"
        strokeWidth="1"
        strokeLinecap="round"
        fill="none"
        opacity="0.35"
      />
    </svg>
  );
}
