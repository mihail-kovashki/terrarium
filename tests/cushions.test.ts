import { expect, it } from "vitest";
import { groundHeight } from "../src/sim/ground";
import { looksAge } from "../src/sim/growth";
import type { Item } from "../src/sim/items";
import { deserialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { fitPlant } from "../src/sim/shapes/fit";
import { soilHeight } from "../src/sim/soil";
import { groundOf, isMoss, layOutItems } from "../src/sim/surface";
import saved from "./jars/ferns-in-moss.json?raw";

const opened = deserialize(saved, 0);
if (!opened.ok) throw new Error(opened.reason);
const { soil, items } = opened.state;
const ferns = items.filter(({ kind }) => kind === "fern");

/** The highest moss within a few centimetres of a place, as it is drawn. */
function mossAt(mosses: readonly Item[], x: number, z: number): number {
  const { ground } = layOutItems(soil, items);
  let highest = -Infinity;
  for (const moss of mosses) {
    const { positions } = fitPlant(itemShape("moss", moss.seed, looksAge(moss)), moss, ground);
    const foot = groundHeight(ground, moss.x, moss.z);
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.hypot(moss.x + positions[i]! - x, moss.z + positions[i + 2]! - z) < 0.04) highest = Math.max(highest, foot + positions[i + 1]!);
    }
  }
  return highest;
}

const footOf = (fern: Item, among: readonly Item[]) => {
  const ground = groundOf(fern, layOutItems(soil, among).ground);
  return groundHeight(ground, fern.x, fern.z);
};

it("keeps ferns on top of the moss beside a stone, where they stood before", () => {
  const { ground } = layOutItems(soil, items);
  const onMoss = ferns.filter(({ x, z }) => mossAt(items.filter(isMoss), x, z) > soilHeight(soil, x, z) + 0.2);
  expect(onMoss.length).toBeGreaterThan(0);
  for (const fern of onMoss) expect(footOf(fern, items)).toBe(groundHeight(ground, fern.x, fern.z));
});

it("lets them down to the soil once the moss is gone", () => {
  const bare = items.filter((item) => !isMoss(item));
  const lower = ferns.filter((fern) => footOf(fern, bare) < footOf(fern, items) - 0.05);
  expect(lower.length).toBeGreaterThan(0);
});
