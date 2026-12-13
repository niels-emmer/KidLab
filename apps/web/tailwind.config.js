/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        "accent-coral": {
          DEFAULT: "hsl(var(--accent-coral))",
          soft: "hsl(var(--accent-coral-soft))",
        },
        "accent-sunshine": {
          DEFAULT: "hsl(var(--accent-sunshine))",
          soft: "hsl(var(--accent-sunshine-soft))",
        },
        "accent-mint": {
          DEFAULT: "hsl(var(--accent-mint))",
          soft: "hsl(var(--accent-mint-soft))",
        },
        "accent-sky": {
          DEFAULT: "hsl(var(--accent-sky))",
          soft: "hsl(var(--accent-sky-soft))",
        },
        "accent-grape": {
          DEFAULT: "hsl(var(--accent-grape))",
          soft: "hsl(var(--accent-grape-soft))",
        },
        "accent-bubblegum": {
          DEFAULT: "hsl(var(--accent-bubblegum))",
          soft: "hsl(var(--accent-bubblegum-soft))",
        },
      },
      borderRadius: {
        xl: "calc(var(--radius) + 6px)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 6px)",
        sm: "calc(var(--radius) - 10px)",
      },
      fontFamily: {
        sans: [
          "ui-rounded",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        soft: "0 12px 40px -18px hsl(var(--foreground) / 0.35)",
        e1: "0 1px 2px hsl(230 40% 12% / .06)",
        e2: "0 12px 32px -16px hsl(230 40% 12% / .28)",
        e3: "0 24px 64px -24px hsl(230 40% 12% / .40)",
        sticker: "0 6px 0 hsl(var(--secondary))",
        button: "var(--shadow-button)",
        "button-hover": "var(--shadow-button-hover)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        pop: {
          "0%": { transform: "scale(0.94)", opacity: "0" },
          "70%": { transform: "scale(1.02)" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "slide-in": {
          from: { transform: "translateX(24px)", opacity: "0" },
          to: { transform: "translateX(0)", opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 200ms cubic-bezier(.2,.8,.2,1)",
        pop: "pop 220ms cubic-bezier(.2,.9,.3,1.2)",
        "slide-in": "slide-in 240ms ease-out",
      },
    },
  },
  plugins: [],
};
