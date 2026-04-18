import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef5ff",
          100: "#d9e8ff",
          200: "#b9d3ff",
          300: "#8bb4ff",
          400: "#5e8dff",
          500: "#3566f2",
          600: "#2448d6",
          700: "#1c37a8",
          800: "#18307c",
          900: "#0f1e54",
        },
        ink: {
          50: "#f6f7f9",
          100: "#edeef3",
          200: "#d8dbe4",
          300: "#b8bdcd",
          400: "#8b93ab",
          500: "#606a85",
          600: "#444d66",
          700: "#323a51",
          800: "#1e2438",
          900: "#0b0f1d",
        },
        ember: {
          50: "#fff5ed",
          100: "#ffe4cc",
          400: "#ff9a4a",
          500: "#f97316",
          600: "#dd5b0a",
          700: "#b04409",
        },
        moss: {
          50: "#edf8ef",
          100: "#d1efd5",
          400: "#4aae63",
          500: "#2b8f45",
          600: "#1e7035",
          700: "#164f27",
        },
        plum: {
          50: "#f7f1ff",
          100: "#ebdcff",
          400: "#a969ff",
          500: "#8b3dff",
          600: "#6f22e0",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Fraunces", "Georgia", "serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "SF Mono", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 30, 84, 0.04), 0 4px 14px rgba(15, 30, 84, 0.06)",
        pop: "0 8px 30px rgba(15, 30, 84, 0.12)",
        glow: "0 0 0 4px rgba(53, 102, 242, 0.16)",
      },
      backgroundImage: {
        "brand-gradient":
          "linear-gradient(135deg, #2448d6 0%, #3566f2 55%, #5e8dff 100%)",
        "ink-gradient": "linear-gradient(180deg, #0b0f1d 0%, #18243d 100%)",
        "paper-grid":
          "linear-gradient(rgba(15,30,84,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(15,30,84,0.04) 1px, transparent 1px)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(0.9)", opacity: "0.7" },
          "80%,100%": { transform: "scale(1.7)", opacity: "0" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        breath: {
          "0%,100%": { opacity: "0.6" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 1.8s ease-out infinite",
        shimmer: "shimmer 2.2s linear infinite",
        "fade-up": "fade-up 320ms ease-out",
        breath: "breath 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
