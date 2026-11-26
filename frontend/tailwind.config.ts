import type { Config } from "tailwindcss";

/** NikoVella-style: enables `bg-gold/15`, `border-ink/10`, etc. */
function withAlpha(cssVar: string) {
  return `color-mix(in srgb, ${cssVar} calc(100% * <alpha-value>), transparent)`;
}

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
      colors: {
        ink: withAlpha("var(--ink)"),
        canvas: withAlpha("var(--canvas)"),
        surface: withAlpha("var(--surface)"),
        inset: withAlpha("var(--inset)"),
        border: withAlpha("var(--border)"),
        muted: withAlpha("var(--muted)"),
        accent: withAlpha("var(--accent)"),
        success: withAlpha("var(--success)"),
        danger: withAlpha("var(--danger)"),
        cta: withAlpha("var(--cta)"),
        "cta-hover": withAlpha("var(--cta-hover, var(--cta))"),
        "on-cta": withAlpha("var(--on-cta)"),
        "on-accent": withAlpha("var(--on-accent)"),
        // Market shop tokens — resolved under `.market-root`
        cream: withAlpha("var(--cream)"),
        gold: withAlpha("var(--gold)"),
        "gold-hover": withAlpha("var(--gold-hover)"),
        "gold-muted": withAlpha("var(--gold-muted)"),
        stone: withAlpha("var(--stone)"),
        rose: withAlpha("var(--rose)"),
        "rose-soft": withAlpha("var(--rose-soft)"),
      },
      borderRadius: {
        lg: "0.5rem",
        xl: "0.75rem",
        "2xl": "1rem",
        card: "var(--radius-card, 1.25rem)",
        control: "var(--radius-control, 1rem)",
      },
      boxShadow: {
        soft: "var(--shadow-soft, 0 12px 32px rgba(10, 10, 10, 0.06))",
      },
      // Market typography scale — values live on `.market-root` in shop.css.
      letterSpacing: {
        display: "var(--tracking-display, -0.025em)",
        price: "var(--tracking-price, -0.025em)",
        body: "var(--tracking-body, 0.025em)",
        meta: "var(--tracking-meta, 0.025em)",
        cta: "var(--tracking-cta, 0.025em)",
        caps: "var(--tracking-caps, 0.2em)",
      },
    },
  },
  plugins: [],
};

export default config;
