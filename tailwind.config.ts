import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Mo brand colours. The blue and purple scales are rebuilt around Mo
      // blue (#3ca5de) and Mo purple (#8743f7) at 500, so every blue-* and
      // purple-* class on the site uses the brand colours.
      colors: {
        mo: { blue: "#3ca5de", purple: "#8743f7", ink: "#0b0b10" },
        blue: {
          50: "#eef8fd",
          100: "#d6eefa",
          200: "#ade0f5",
          300: "#7dcbed",
          400: "#52b6e4",
          500: "#3ca5de",
          600: "#2788c0",
          700: "#216c99",
          800: "#1f5a7e",
          900: "#1d4b68",
          950: "#133045",
        },
        purple: {
          50: "#f5f0ff",
          100: "#ece2ff",
          200: "#dac9ff",
          300: "#c0a1fe",
          400: "#a372fb",
          500: "#8743f7",
          600: "#7a2bed",
          700: "#6a1fd4",
          800: "#581cad",
          900: "#48198b",
          950: "#2d0c5e",
        },
      },
      backgroundImage: {
        "mo-gradient": "linear-gradient(135deg, #3ca5de, #8743f7)",
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
  darkMode: 'class',
};
export default config;
