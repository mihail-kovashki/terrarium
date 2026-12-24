import { defineConfig } from "vite";
import { fetchEarly, isEarly } from "./scripts/fetch-early.mjs";
import { movedFrom } from "./scripts/hosting.mjs";
import { joinPictures } from "./scripts/join-pictures.mjs";
import { linkPicture } from "./scripts/link.mjs";
import { packModels } from "./scripts/pack-models.mjs";
import { version } from "./scripts/version.mjs";

export default defineConfig({
  // The built game finds its files from wherever it is put.
  base: "./",
  define: { "import.meta.env.VITE_VERSION": JSON.stringify(version()), "import.meta.env.VITE_MOVED_FROM": JSON.stringify(movedFrom()) },
  plugins: [packModels(), fetchEarly(), linkPicture(), joinPictures()],
  // The bonsai is an experiment with a page of its own. The third page takes in jars from an address where the game was before.
  build: {
    rollupOptions: {
      input: ["index.html", "bonsai.html", "arriving.html"],
      // Without this, small things that the first question shares with the game would lie in the same large file as three.js.
      output: { manualChunks: (id) => (isEarly(id) ? "early" : undefined) },
    },
  },
  // Growing plants takes a while on the small machines that check pull requests. This only ends what hangs.
  test: { testTimeout: 20_000 },
});
