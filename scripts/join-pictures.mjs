/**
 * Joins the small pictures of landscapes and plants that show side by side, so
 * that looking through them takes a few requests and not a hundred.
 * `npm run build` does it in dist. The pictures in `public` stay files of their
 * own, and every byte of them stays as it is, so redrawing one is all there is
 * to do. `src/app/sheets.ts` says which go together, and
 * `src/app/smallPictures.ts` takes them apart again.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** @param {{ name: string, picture: Uint8Array }[]} pictures */
export function joined(pictures) {
  const list = Buffer.from(JSON.stringify(pictures.map(({ name, picture }) => [name, picture.length])));
  const length = Buffer.alloc(4);
  length.writeUInt32LE(list.length);
  return Buffer.concat([length, list, ...pictures.map(({ picture }) => picture)]);
}

/** For Vite: joins the pictures of a finished build. */
export function joinPictures() {
  let root = "";
  let dist = "";
  return {
    name: "join-pictures",
    apply: "build",
    configResolved(config) {
      root = config.root;
      dist = join(root, config.build.outDir);
    },
    async closeBundle() {
      // The game itself knows which go together, so its own code is asked.
      const { runnerImport } = await import("vite");
      const { module } = await runnerImport("/src/app/sheets.ts", { root, configFile: false, logLevel: "error" });
      let [pictures, files] = [0, 0];
      for (const [folder, sheets] of Object.entries(module.sheets())) {
        await mkdir(join(dist, folder, "joined"), { recursive: true });
        for (const [sheet, names] of Object.entries(sheets)) {
          const parts = await Promise.all(names.map(async (name) => ({ name, picture: await readFile(join(dist, folder, `${name}.webp`)) })));
          await writeFile(join(dist, folder, "joined", `${sheet}.bin`), joined(parts));
          pictures += parts.length;
          files += 1;
        }
      }
      console.log(`joined ${pictures} small pictures into ${files} files`);
    },
  };
}
