import { defineConfig } from "vite";
import { packModels } from "./scripts/pack-models.mjs";

export default defineConfig({ plugins: [packModels()] });
