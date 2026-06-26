import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages project sites are served from a subpath
// (https://<user>.github.io/a-through-t/), so the production build needs that
// base. Dev and preview serve from root for convenience.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/a-through-t/" : "/",
}));
