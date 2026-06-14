import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages serves a project site under /<repo-name>/.
// Set VITE_BASE (or edit the fallback) to match your repo name, e.g. "/fifa-wc-2026/".
// For a user/org root site (username.github.io) or local dev, use "/".
const base = process.env.VITE_BASE ?? "/fifa-wc-2026/";

export default defineConfig({
  base,
  plugins: [react()],
  server: { port: 5173 },
});
