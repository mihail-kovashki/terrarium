import { describe, expect, it } from "vitest";
import { catchUp, DAY_MS, grow } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { pour } from "../src/sim/layers";
import { guessPages, jarOn, pagesBetween } from "../src/sim/pages";
import { deserialize, SAVE_VERSION, serialize } from "../src/sim/save";
import { pullSoil } from "../src/sim/soil";
import { createJar, type JarState } from "../src/sim/state";

const NOW = 1_700_000_000_000;

function planted(): JarState {
  const state = createJar(3, NOW);
  placeItem(state, nextItem(state, "fern", { x: 0.2, z: 0.1 }));
  placeItem(state, nextItem(state, "rock", { x: -0.3, z: 0.2 }));
  placeItem(state, nextItem(state, "moss", { x: 0, z: -0.4 }));
  return state;
}
function again(state: JarState): JarState {
  const loaded = deserialize(serialize(state), state.lastSeen);
  if (!loaded.ok) throw new Error(loaded.reason);
  return loaded.state;
}
const days = (state: JarState) => state.pages.map(({ day }) => day);

describe("what a jar remembers", () => {
  it("keeps a page after a day, a week, a month and each year", () => {
    expect(pagesBetween(0, 800 * DAY_MS)).toEqual([1, 7, 30, 365, 730]);
    expect(pagesBetween(DAY_MS, 7 * DAY_MS)).toEqual([7]);
    expect(pagesBetween(0, DAY_MS - 1)).toEqual([]);
  });

  it("shows each page as the jar was, whatever happened since", () => {
    const state = planted();
    grow(state, 2 * DAY_MS);
    const [fern, rock] = state.items;
    fern!.x = -0.6;
    state.items = state.items.filter((item) => item !== rock);
    grow(state, 6 * DAY_MS);
    expect(days(state)).toEqual([1, 7]);
    const [first, week] = state.pages.map((page) => jarOn(page, state));
    expect(first!.items.map(({ kind, x, age }) => [kind, x, age])).toEqual([["fern", 0.2, DAY_MS], ["rock", -0.3, 0], ["moss", 0, DAY_MS]]);
    expect(week!.items.map(({ kind, x, age }) => [kind, x, age])).toEqual([["fern", -0.6, 7 * DAY_MS], ["moss", 0, 7 * DAY_MS]]);
  });

  it("has the same pages after a long time away as when somebody watched", () => {
    const [away, watched] = [planted(), planted()];
    catchUp(away, NOW + 40 * DAY_MS);
    for (let day = 0; day < 40; day += 0.5) grow(watched, DAY_MS / 2);
    expect(away.pages).toEqual(watched.pages);
  });

  it("puts what was written on the next page, and only there", () => {
    const state = planted();
    state.words = "Grandmother's fern";
    grow(state, 8 * DAY_MS);
    expect(state.pages.map(({ words }) => words)).toEqual(["Grandmother's fern", ""]);
    expect(state.words).toBe("");
  });

  it("has no page while there is nothing in the jar", () => {
    const state = createJar(3, NOW);
    grow(state, 8 * DAY_MS);
    expect(state.pages).toEqual([]);
  });

  it("saves all of it, also when ground, layers and things have changed", () => {
    const state = planted();
    grow(state, 1.5 * DAY_MS);
    state.soil = pullSoil(state.soil, 0.3, 0.3, 0.3);
    Object.assign(state, pour(state, "sand", { x: 0, z: 0, reach: 0.4, strength: 1, seconds: 1, level: 0.4 }));
    state.items[0]!.turn = 1.25;
    state.furrows = [[0.1, 0.1, 0.2, 0.15]];
    placeItem(state, nextItem(state, "fern", { x: 0.5, z: 0.5 }));
    grow(state, 7 * DAY_MS);
    state.items.shift();
    state.landscape = "highlands";
    state.water = 0.4;
    state.scatter = [{ what: "acorns", x: 0.1, z: 0.2, seed: 5 }];
    grow(state, 30 * DAY_MS + 123.456);
    const saved = again(state);
    // Heights are saved as whole numbers, so a second round has nothing left to round.
    expect(days(saved)).toEqual([1, 7, 30]);
    expect(serialize(again(saved))).toBe(serialize(saved));
    saved.pages.forEach((page, i) => {
      const { soil, items, layers, ...rest } = state.pages[i]!;
      expect(page).toMatchObject(rest);
      soil.heights.forEach((height, at) => expect(Math.abs(page.soil.heights[at]! - height)).toBeLessThan(1e-4));
      expect(page.layers.map(({ material }) => material)).toEqual(layers.map(({ material }) => material));
      expect(page.items.length).toBe(items.length);
      page.items.forEach((item, at) => {
        expect(Math.abs(item.age - items[at]!.age)).toBeLessThan(1500);
        expect({ ...item, age: 0 }).toEqual({ ...items[at]!, age: 0 });
      });
    });
  });

  it("takes little room when nothing was changed", () => {
    const state = planted();
    const before = serialize(state).length;
    grow(state, 400 * DAY_MS);
    expect(days(state)).toEqual([1, 7, 30, 365]);
    expect(serialize(state).length - before).toBeLessThan(400);
  });

  it("guesses the pages of a jar from before, from the plants that are still there", () => {
    const state = planted();
    grow(state, 5 * DAY_MS);
    placeItem(state, nextItem(state, "fern", { x: 0.5, z: 0.5 }));
    grow(state, 5 * DAY_MS);
    const { pages: _, words: __, ...old } = { ...JSON.parse(serialize(state)), version: SAVE_VERSION - 1 };
    const loaded = deserialize(JSON.stringify(old), state.lastSeen);
    if (!loaded.ok) throw new Error(loaded.reason);
    expect(loaded.state.pages).toEqual(guessPages(state));
    expect(loaded.state.pages.map(({ day, guessed, items }) => [day, guessed, items.length])).toEqual([[1, true, 3], [7, true, 4]]);
    expect(loaded.state.items).toEqual(state.items);
  });

  it("opens a jar whose pages are broken, without them", () => {
    const state = planted();
    grow(state, 8 * DAY_MS);
    const broken = { ...JSON.parse(serialize(state)), pages: [{ day: 1, items: [99] }] };
    const loaded = deserialize(JSON.stringify(broken), NOW);
    expect(loaded.ok && loaded.state.items).toEqual(state.items);
    expect(loaded.ok && loaded.state.pages).toEqual([]);
  });
});
