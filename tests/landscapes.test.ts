import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { History, setLandscape } from "../src/sim/history";
import { nextItem, placeItem, type ItemKind } from "../src/sim/items";
import type { Landscape } from "../src/sim/landscapes";
import { deserialize, serialize } from "../src/sim/save";
import { pullSoil } from "../src/sim/soil";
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
});
