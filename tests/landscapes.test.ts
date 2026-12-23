import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { landscapeOf, LANDSCAPES, newJar } from "../src/landscape";
import { History, setLandscape } from "../src/sim/history";
import { nextItem, placeItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { deserialize, serialize } from "../src/sim/save";
import { createSoil, pullSoil, SOIL, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { TANK } from "../src/sim/tank";
import { VESSELS } from "../src/sim/vessels";

function fullJar() {
  const state = newJar("forest", 11, 5);
  for (const [i, kind] of ["moss", "rock", "fern", "wood", "vine"].entries()) {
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

  it("is a forest in jars from before there were landscapes, on the ground they had", () => {
    const state = { ...fullJar(), soil: createSoil(3) };
    const old = JSON.parse(serialize(state));
    old.version = 7;
    delete old.landscape;
    expect(deserialize(JSON.stringify(old), 5)).toEqual({ ok: true, state });
  });

  it("may be one this version does not know, which keeps its name and still opens", () => {
    const state = createJar(1, 0, "moon");
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
    expect(landscapeOf("moon")).toBe(landscapeOf("forest"));
  });

  it("changes nothing else, and the change can be undone", () => {
    const state = fullJar();
    const before = structuredClone(state);
    const { soil } = state;
    const history = new History();
    history.record(setLandscape(state, "elsewhere"));
    expect(state).toEqual({ ...before, landscape: "elsewhere" });
    expect(state.soil).toBe(soil);
    history.undo(state);
    expect(state).toEqual(before);
    history.redo(state);
    expect(state).toEqual({ ...before, landscape: "elsewhere" });
  });
});

const pictures = Object.keys(import.meta.glob("../public/landscapes/*.webp", { query: "?url" }));

/** Every colour in a description, however deep. */
const colours = (value: unknown): string[] =>
  typeof value === "string"
    ? value.startsWith("#") ? [value] : []
    : typeof value === "object" && value ? Object.values(value).flatMap(colours) : [];

describe.each([...LANDSCAPES])("the landscape %s", (name, landscape) => {
  it("is described in full", () => {
    expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
    expect(landscape.label.length).toBeGreaterThan(2);
    expect(landscape.label.length).toBeLessThan(26);
    expect(landscape.feel.length).toBeLessThan(60);
    for (const colour of colours(landscape)) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("suggests a vessel that everyone can choose", () => {
    if (landscape.vessel === undefined) return;
    expect([...VESSELS.keys()]).toContain(landscape.vessel);
    // The aquarium is still behind a switch.
    expect(landscape.vessel).not.toBe(TANK.name);
  });

  it("has a small picture for the New jar menu", () => {
    expect(pictures, "npm run pictures -- --thumbs makes it").toContain(`../public/landscapes/${name}.webp`);
  });

  it("offers between five and seven things first, all of which exist, and the rest once", () => {
    const { first, more } = offers(name);
    expect(first.map((offer) => offer.name)).toEqual(landscape.first);
    expect(first.length).toBeGreaterThanOrEqual(5);
    expect(first.length).toBeLessThanOrEqual(7);
    const all = [...first, ...more];
    expect(new Set(all).size).toBe(all.length);
    expect(more).not.toHaveLength(0);
  });

  it("has a sample planting of things that exist, inside the glass", () => {
    const { first, more } = offers(name);
    const known = new Set([...first, ...more].flatMap((offer) => [offer.name, ...offer.models]));
    expect(landscape.sample.length).toBeGreaterThan(5);
    expect(landscape.sample.length).toBeLessThan(31);
    for (const [offer, x, z] of landscape.sample) {
      expect(known, offer).toContain(offer);
      expect(Math.hypot(x, z)).toBeLessThan(JAR.innerRadius);
    }
  });

  it("starts with ground that soil can hold, alike for a seed and different between seeds", () => {
    const heights = Array.from({ length: 12 }, (_, seed) => newJar(name, seed, 0).soil);
    for (const [seed, soil] of heights.entries()) {
      expect(newJar(name, seed, 0).soil).toEqual(soil);
      expect(Math.min(...soil.heights)).toBeGreaterThanOrEqual(SOIL.lowest);
      expect(Math.max(...soil.heights)).toBeLessThanOrEqual(SOIL.highest);
    }
    expect(heights[0]).not.toEqual(heights[1]);
  });

  it("leaves at least half of the ground gentle enough to put things on", () => {
    const { soil } = newJar(name, 5, 0);
    let steep = 0;
    let all = 0;
    for (let x = -1; x <= 1; x += 0.1) {
      for (let z = -1; z <= 1; z += 0.1) {
        if (Math.hypot(x, z) > JAR.innerRadius - 0.1) continue;
        all++;
        const slope = Math.hypot(
          soilHeight(soil, x + 0.04, z) - soilHeight(soil, x - 0.04, z),
          soilHeight(soil, x, z + 0.04) - soilHeight(soil, x, z - 0.04),
        ) / 0.08;
        if (slope > 0.8) steep++;
      }
    }
    expect(steep / all).toBeLessThan(0.5);
  });
});
