/**
 * Builds the page that stands at the old address once the game has a new one.
 * It is all that stands there then: it hands everything that the browser keeps
 * for the old address to the new one. docs/HOSTING.md says when.
 *
 *   npm run moving -- https://the-new-address.example/
 *
 * The result is in `frozen/moving`. Nothing leaves this computer.
 */
import { cp, mkdir, rename, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { prepareForHost } from "./hosting.mjs";

/** @param {string} to the new address  @param {string} folder where the page is put */
export async function buildMoving(to, folder) {
  const place = new URL(to);
  if (!/^https?:$/.test(place.protocol)) throw new Error(`${to} is not an address of a page`);
  // Its pages are beside each other, whether or not the address ends in a slash.
  if (!place.pathname.endsWith("/")) place.pathname += "/";
  place.search = place.hash = "";
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  await build({
    configFile: false,
    base: "./",
    publicDir: false,
    logLevel: "error",
    define: { "import.meta.env.VITE_MOVES_TO": JSON.stringify(place.href) },
    build: { outDir: folder, emptyOutDir: true, rollupOptions: { input: "leaving.html" } },
  });
  await rename(`${folder}/leaving.html`, `${folder}/index.html`);
  // Somebody may have kept the address of the bonsai.
  await cp(`${folder}/index.html`, `${folder}/bonsai.html`);
  await cp("public/icon.svg", `${folder}/icon.svg`);
  await prepareForHost(folder);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const to = process.argv[2] ?? "";
  if (!URL.canParse(to)) {
    console.error("Say where the game is now: npm run moving -- https://the-new-address.example/");
    process.exit(1);
  }
  await buildMoving(to, "frozen/moving");
  console.log(`frozen/moving is ready. At the old address it hands the jars over to ${to}`);
}
