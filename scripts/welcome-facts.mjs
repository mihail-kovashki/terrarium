import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

/** What a landscape says that nobody sees in a picture of it. */
const UNSEEN = ["label", "group", "feel", "sounds", "seasons", "first", "art"];

/**
 * What the pictures of the first landscape show, in numbers: how it is made, what stands in it, how large each
 * plant is by then, and which models it takes. `npm run pictures -- --welcome` writes it down beside the
 * pictures, and `tests/welcomePictures.test.mjs` notices when the game has moved on without them.
 * `load` gets a module of the game.
 */
export async function welcomeFacts(load) {
  const [{ FIRST_LANDSCAPE, landscapeOf, vesselOf }, { YOUNG }, { MATURE_MS }, { itemShape }, { isPlant }, { SHAPES, LIFTED }] = await Promise.all(
    ["landscape", "app/planting", "sim/growth", "sim/shapes/index", "sim/items", "app/waiting"].map((file) => load(`/src/${file}.ts`)),
  );
  const look = landscapeOf(FIRST_LANDSCAPE);
  const vessel = vesselOf(FIRST_LANDSCAPE);
  const things = {};
  for (const [name] of look.sample) {
    const model = new URL(`../public/models/${name}.glb`, import.meta.url);
    if (existsSync(model)) things[name] = { file: createHash("sha256").update(readFileSync(model)).digest("hex").slice(0, 16) };
    else if (isPlant(name)) {
      const { positions } = itemShape(name, 7, MATURE_MS * YOUNG, null);
      const reach = [0, 1, 2].map((axis) => positions.reduce((most, value, i) => (i % 3 === axis ? Math.max(most, Math.abs(value)) : most), 0));
      things[name] = { points: positions.length / 3, reach: reach.map((value) => Math.round(value * 1000) / 1000) };
    } else throw new Error(`${name} is neither a model nor a plant`);
  }
  // As it reads back from a file, so that both can be compared.
  return JSON.parse(
    JSON.stringify({
      landscape: FIRST_LANDSCAPE,
      look: Object.fromEntries(Object.entries(look).filter(([key]) => !UNSEEN.includes(key))),
      vessel: { name: vessel.name, view: vessel.view },
      age: YOUNG,
      things,
      frame: { SHAPES, LIFTED },
    }),
  );
}

/** Where they are kept. */
export const FACTS = new URL("../tests/welcomePictures.json", import.meta.url);
