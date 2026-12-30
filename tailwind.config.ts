import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Marca LOCA! (docs/BRAND.md)
        marca: {
          rosa: "#F50468",
          negro: "#1C1C1C",
          verde: "#4D8B31",
          naranja: "#FF7F11",
          gris: "#B7B7B7",
          amarillo: "#FDE12D",
          azul: "#1282A2",
          ciruela: "#610345",
        },

        // ── Tokens semánticos (light en :root, dark en .dark, ver globals.css) ──
        // Usan la técnica hsl(var(--x) / <alpha-value>) para conservar los
        // modificadores de opacidad de Tailwind (bg-card/70, border-border/50, …).
        background: "hsl(var(--background) / <alpha-value>)",
        card: "hsl(var(--card) / <alpha-value>)",
        "card-glass": "hsl(var(--card-glass) / <alpha-value>)",
        "surface-subtle": "hsl(var(--surface-subtle) / <alpha-value>)",
        "surface-muted": "hsl(var(--surface-muted) / <alpha-value>)",
        "surface-inverse": "hsl(var(--surface-inverse) / <alpha-value>)",
        overlay: "hsl(var(--overlay) / <alpha-value>)",

        foreground: "hsl(var(--foreground) / <alpha-value>)",
        "foreground-soft": "hsl(var(--foreground-soft) / <alpha-value>)",
        "foreground-muted": "hsl(var(--foreground-muted) / <alpha-value>)",
        "muted-foreground": "hsl(var(--muted-foreground) / <alpha-value>)",
        "muted-foreground-2": "hsl(var(--muted-foreground-2) / <alpha-value>)",
        faint: "hsl(var(--faint) / <alpha-value>)",

        "border-subtle": "hsl(var(--border-subtle) / <alpha-value>)",
        border: "hsl(var(--border) / <alpha-value>)",
        "border-strong": "hsl(var(--border-strong) / <alpha-value>)",

        input: "hsl(var(--input) / <alpha-value>)",
        "input-border": "hsl(var(--input-border) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",

        accent: "hsl(var(--accent) / <alpha-value>)",
        "accent-strong": "hsl(var(--accent-strong) / <alpha-value>)",
        "accent-foreground": "hsl(var(--accent-foreground) / <alpha-value>)",
        "accent-subtle-bg": "hsl(var(--accent-subtle-bg) / <alpha-value>)",
        "accent-subtle-fg": "hsl(var(--accent-subtle-fg) / <alpha-value>)",
        "accent-subtle-ring": "hsl(var(--accent-subtle-ring) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-outfit)", "sans-serif"],
        texto: ["var(--font-source)", "sans-serif"],
        grito: ["var(--font-boldonse)", "sans-serif"],
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        // La marca no usa sombras ni brillos (docs/BRAND.md §9). Quedan los
        // nombres para no romper clases hasta que se barran; todas en "none"
        // salvo la del modal, que separa del fondo.
        soft: "none",
        card: "none",
        lift: "none",
        pop: "0 24px 70px -20px rgba(0,0,0,0.35)",
        glow: "none",
        "glow-lima": "none",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      keyframes: {
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "orb-drift": {
          "0%, 100%": { transform: "translate(0,0) scale(1)" },
          "50%": { transform: "translate(10px,-12px) scale(1.06)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.5s cubic-bezier(0.16,1,0.3,1)",
        "fade-in": "fade-in 0.4s ease-out",
        "scale-in": "scale-in 0.35s cubic-bezier(0.16,1,0.3,1)",
        float: "float 5s ease-in-out infinite",
        "orb-drift": "orb-drift 12s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
