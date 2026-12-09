import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: "420px",
      },
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "-apple-system", "sans-serif"],
        heading: ["var(--font-heading)", "var(--font-body)", "system-ui", "sans-serif"],
        signature: ["var(--font-signature)", "cursive"],
      },
      colors: {
        primary: {
          50: "#F0FDFA",
          100: "#CCFBF1",
          200: "#99F6E4",
          300: "#5EEAD4",
          400: "#2DD4BF",
          500: "#14B8A6",
          600: "#0F766E",
          700: "#115E59",
          800: "#134E4A",
          900: "#042F2E",
        },
        accent: {
          50: "#FFF7ED",
          100: "#FFEDD5",
          200: "#FED7AA",
          500: "#EA580C",
          600: "#C2410C",
          700: "#9A3412",
          800: "#7C2D12",
        },
        canvas: "#FAF9F6",
        surface: "#FFFFFF",
        subtle: "#F4F2EE",
        ink: {
          primary: "#1C1917",
          secondary: "#44403C",
          muted: "#57534E",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(28, 25, 23, 0.05), 0 1px 3px rgba(28, 25, 23, 0.04)",
        "card-hover":
          "0 10px 24px -8px rgba(28, 25, 23, 0.12), 0 2px 6px -2px rgba(28, 25, 23, 0.05)",
        popover:
          "0 10px 25px -5px rgba(28, 25, 23, 0.12), 0 4px 10px -4px rgba(28, 25, 23, 0.06)",
        modal: "0 20px 45px -12px rgba(28, 25, 23, 0.22)",
      },
      keyframes: {
        hmFadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        hmZoomIn: {
          "0%": { opacity: "0", transform: "scale(0.96)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        hmSlideUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "hm-fade-in": "hmFadeIn 160ms ease-out",
        "hm-zoom-in": "hmZoomIn 180ms cubic-bezier(0.16, 1, 0.3, 1)",
        "hm-slide-up": "hmSlideUp 200ms cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
