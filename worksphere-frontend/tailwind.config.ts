import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1c2733",
        paper: "#f5f6f8",
        line: "#dde1e7",
        // One accent per role: the sidebar colour tells you which workspace you are in.
        admin: "#7c3aed",
        owner: "#0f766e",
        manager: "#c2410c",
        member: "#1d4ed8",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
