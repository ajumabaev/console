import type { Config } from "tailwindcss";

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
        ink: "var(--ink)",
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        inset: "var(--inset)",
        border: "var(--border)",
        muted: "var(--muted)",
        accent: "var(--accent)",
        success: "var(--success)",
        danger: "var(--danger)",
        cta: "var(--cta)",
        "cta-hover": "var(--cta-hover, var(--cta))",
        "on-cta": "var(--on-cta)",
        "on-accent": "var(--on-accent)",
        // Market (StoreBox) shop tokens — resolved under `.market-root`
        cream: "var(--cream)",
        gold: "var(--gold)",
        "gold-hover": "var(--gold-hover)",
        "gold-muted": "var(--gold-muted)",
        stone: "var(--stone)",
        rose: "var(--rose)",
        "rose-soft": "var(--rose-soft)",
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
    },
  },
  plugins: [],
};

export default config;
