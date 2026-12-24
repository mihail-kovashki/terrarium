import { defineConfig } from "vite";
import { packModels } from "./scripts/pack-models.mjs";

export default defineConfig({
  plugins: [packModels()],
  // The bonsai is an experiment with a page of its own.
  build: { rollupOptions: { input: ["index.html", "bonsai.html"] } },
});
