import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        white: "var(--news-white)",
        paper: "var(--news-paper)",
        surface: "var(--news-white)",
        ink: "var(--news-ink)",
        muted: "var(--news-muted)",
        hairline: "var(--news-hairline)",
        accent: "var(--news-accent)",
        "accent-soft": "var(--news-accent-soft)",
        "approved-ink": "var(--news-approved-ink)",
        slate: {
          50: "var(--news-paper)",
          100: "var(--news-rail)",
          200: "var(--news-hairline)",
          300: "var(--news-hairline)",
          400: "var(--news-muted)",
          500: "var(--news-muted)",
          600: "var(--news-muted)",
          700: "var(--news-ink)",
          800: "var(--news-ink)",
          900: "var(--news-ink)",
          950: "var(--news-ink)",
        },
        indigo: {
          100: "var(--news-accent-soft)",
          600: "var(--news-accent)",
          700: "var(--news-accent)",
          800: "var(--news-accent)",
        },
        emerald: {
          100: "var(--news-approved-bg)",
          700: "var(--news-approved-ink)",
        },
        amber: {
          50: "var(--news-review-bg)",
          100: "var(--news-review-bg)",
          200: "var(--news-hairline)",
          800: "var(--news-review-ink)",
        },
        red: {
          600: "var(--news-accent)",
          700: "var(--news-accent)",
        },
      },
      fontFamily: {
        editorial: ["var(--font-newsreader)", "Georgia", "serif"],
        ui: ["var(--font-ibm-plex-sans)", "Arial", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;