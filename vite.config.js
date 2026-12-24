import { defineConfig } from "vite";
import { linkPicture } from "./scripts/link.mjs";
import { packModels } from "./scripts/pack-models.mjs";
import { version } from "./scripts/version.mjs";

export default defineConfig({
  // The built game finds its files from wherever it is put.
  base: "./",
  define: { "import.meta.env.VITE_VERSION": JSON.stringify(version()) },
  plugins: [packModels(), linkPicture()],
  // The bonsai is an experiment with a page of its own.
  build: { rollupOptions: { input: ["index.html", "bonsai.html"] } },
  // Growing plants takes a while on the small machines that check pull requests. This only ends what hangs.
  test: { testTimeout: 20_000 },
});
