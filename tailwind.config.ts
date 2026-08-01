import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // 家居品牌调性：暖木 + 藤编 + 米白
        clay: {
          50: "#faf7f4",
          100: "#f3ede6",
          200: "#e6d9cc",
          300: "#d5c1ac",
          400: "#bfa287",
          500: "#a9866c",
          600: "#8f6c55",
          700: "#735646",
          800: "#5c463b",
          900: "#4b3a32",
        },
        moss: {
          50: "#f4f7f3",
          100: "#e4ece1",
          400: "#84a179",
          600: "#4f6b48",
          700: "#3e5439",
        },
        ink: {
          500: "#6b6560",
          700: "#3d3835",
          900: "#221f1d",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Noto Sans Thai",
          "Noto Sans",
          "PingFang SC",
          "Microsoft YaHei",
          "sans-serif",
        ],
        display: ["var(--font-display)", "Georgia", "Songti SC", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(34,31,29,.04), 0 8px 24px -12px rgba(34,31,29,.16)",
        lift: "0 2px 6px rgba(34,31,29,.06), 0 18px 40px -20px rgba(34,31,29,.28)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in": {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up .4s cubic-bezier(.2,.7,.3,1) both",
        "slide-in": "slide-in .25s cubic-bezier(.2,.7,.3,1) both",
      },
    },
  },
  plugins: [],
};

export default config;
