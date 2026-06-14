/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Near-black sporty surface palette
        ink: {
          900: "#0a0c10",
          800: "#0f1219",
          700: "#161b25",
          600: "#1e2430",
          500: "#2a313f",
        },
        // Vibrant electric-lime accent
        accent: {
          DEFAULT: "#c8ff2e",
          soft: "#a9e000",
          dark: "#6f9400",
        },
        pitch: "#13ff8a",
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ['"Space Grotesk"', '"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(200,255,46,0.12), 0 8px 30px rgba(0,0,0,0.45)",
      },
      keyframes: {
        "fade-in": { "0%": { opacity: 0, transform: "translateY(6px)" }, "100%": { opacity: 1, transform: "translateY(0)" } },
        "pulse-soft": { "0%,100%": { opacity: 1 }, "50%": { opacity: 0.55 } },
      },
      animation: {
        "fade-in": "fade-in 0.35s ease-out",
        "pulse-soft": "pulse-soft 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
