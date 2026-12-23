import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { History, setLandscape } from "../src/sim/history";
import { nextItem, placeItem, type ItemKind } from "../src/sim/items";
import { startingSoil, type Landscape } from "../src/sim/landscapes";
import { deserialize, serialize } from "../src/sim/save";
import { createSoil, pullSoil, SOIL, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

/** Stands in for the landscapes that are still to come. */
const OTHER = "elsewhere" as Landscape;

function fullJar() {
  const state = createJar(11, 5);
  for (const [i, kind] of (["moss", "rock", "fern", "wood", "vine"] as ItemKind[]).entries()) {
    placeItem(state, nextItem(state, kind, { x: Math.cos(i) * 0.5, z: Math.sin(i) * 0.5 }));
  }
  state.soil = pullSoil(state.soil, 0.2, 0.1, 0.25);
  return state;
}

describe("a jar's landscape", () => {
  it("is saved with the jar", () => {
    const state = fullJar();
    expect(JSON.parse(serialize(state)).landscape).toBe("forest");
    expect(deserialize(serialize(state), 5)).toEqual({ ok: true, state });
  });

  it("is a forest in jars from before there were landscapes", () => {
    const state = fullJar();
    const old = JSON.parse(serialize(state));
    old.version = 7;
    delete old.landscape;
    expect(deserialize(JSON.stringify(old), 5)).toEqual({ ok: true, state });
  });

  it("is refused when it is unknown, so that the jar is kept aside", () => {
    const save = JSON.parse(serialize(fullJar()));
    save.landscape = "moon";
    expect(deserialize(JSON.stringify(save), 5).ok).toBe(false);
  });

  it("changes nothing else, and the change can be undone", () => {
    const state = fullJar();
    const before = structuredClone(state);
    const { soil } = state;
    const history = new History();
    history.record(setLandscape(state, OTHER));
    expect(state).toEqual({ ...before, landscape: OTHER });
    expect(state.soil).toBe(soil);
    history.undo(state);
    expect(state).toEqual(before);
    history.redo(state);
    expect(state).toEqual({ ...before, landscape: OTHER });
  });

  it("offers everything, once", () => {
    const { first, more } = offers("forest");
    const all = [...first, ...more];
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(all.map(({ kind }) => kind))).toEqual(new Set(["moss", "fern", "vine", "rock", "wood"]));
    expect(first.map(({ label }) => label)).toEqual(["Moss", "Fern", "Vine", "Rock", "Wood"]);
  });

  it("gives a new forest a low mound, and leaves the ground of older jars alone", () => {
    for (let seed = 0; seed < 40; seed++) {
      const soil = startingSoil("forest", seed);
      expect(startingSoil("forest", seed)).toEqual(soil);
      const highest = Math.max(...soil);
      expect(highest).toBeGreaterThan(SOIL.start + 0.18);
      expect(highest).toBeLessThan(SOIL.start + 0.36);
      // It rises away from where the player first looks.
      expect(soilHeight(soil, -0.4, -0.3)).toBeGreaterThan(soilHeight(soil, 0.35, 0.75) + 0.05);
    }
    const old = { ...JSON.parse(serialize({ ...createJar(3, 0), soil: createSoil(3) })), version: 7 };
    delete old.landscape;
    const opened = deserialize(JSON.stringify(old), 0);
    expect(opened.ok && opened.state.soil).toEqual(createSoil(3));
  });
});
