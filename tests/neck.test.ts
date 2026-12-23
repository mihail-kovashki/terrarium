import { describe, expect, it } from "vitest";
import { JAR } from "../src/sim/jar";
import { findRoom, layOut, placeAmong, placeOnTop, topples, pushesOut, type Thing } from "../src/sim/ground";
import { fitPlacement, nextItem, SCALE, type ItemKind } from "../src/sim/items";
import { itemShape } from "../src/sim/shapes";
import { createSoil, pullSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const state = createJar(3, 0);
const soil = createSoil(3);
const thing = (kind: ItemKind, id: number, x: number, z: number, scale: number, turn = 0): Thing => {
  const item = { ...nextItem(state, kind, { x, z, turn, scale }), id };
  return { item, shape: itemShape(kind, item.seed, 0) };
};
const at = ({ item, shape }: Thing, place: object): Thing => ({ item: { ...item, ...place }, shape });

/** Big rocks on top of each other near the glass. */
const pile = (count: number) =>
  Array.from({ length: count }, (_, i) => thing("rock", i + 1, 0.55, 0, SCALE.largest));

describe("a pile that reaches the neck", () => {
  it("would pass through the glass if only the ground it covers counted", () => {
    expect(layOut(soil, pile(4)).outside.size).toBeGreaterThan(0);
  });

  it.each(["rock", "wood"] as const)("takes one more %s inside the glass, or not at all", (kind) => {
    const below = pile(2);
    const { tops } = layOut(soil, below);
    let moved = 0;
    for (let i = 0; i < 24; i++) {
      const angle = i * 2.4;
      const next = thing(kind, 9, Math.cos(angle), Math.sin(angle), 0.6 + (i % 6) * 0.2, i);
      const place = placeOnTop(tops, next, next.item);
      if (!place) continue;
      expect(layOut(soil, [...below, at(next, place)]).outside.size).toBe(0);
      expect(place.scale).toBe(next.item.scale);
      if (place.x !== next.item.x || place.z !== next.item.z) moved++;
    }
    expect(moved).toBeLessThan(24);
  });

  it("changes nothing for things lower down", () => {
    for (let i = 0; i < 20; i++) {
      const next = thing("wood", 9, Math.cos(i) * 2, Math.sin(i) * 2, 1, i);
      const { tops } = layOut(soil, [thing("rock", 1, 0, 0, 1)]);
      const start = { ...next, item: { ...next.item, ...fitPlacement(JAR, "wood", next.item) } };
      // What would fall off the rock slides, which has tests of its own.
      if (topples(tops, start)) continue;
      expect(placeOnTop(tops, next, next.item)).toEqual(fitPlacement(JAR, "wood", next.item));
    }
  });

  it("finds room for something new however high the middle is", () => {
    const middle = Array.from({ length: 5 }, (_, i) => thing("rock", i + 1, 0, 0, SCALE.largest));
    const next = thing("wood", 9, 0, 0, 1.1);
    const place = findRoom(layOut(soil, middle).tops, next)!;
    expect(layOut(soil, [...middle, at(next, place)]).outside.has(9)).toBe(false);
  });

  it("never pushes what lies on top through the glass when something below is resized", () => {
    const things = [thing("rock", 1, 0.5, 0, 1), thing("rock", 2, 0.5, 0, 1.6), thing("rock", 3, 0.45, 0, 1.6)];
    const before = layOut(soil, things);
    for (const scale of [0.7, 1.2, 1.7]) {
      const found = placeAmong(before, things, 1, { ...things[0]!.item, scale });
      if (!found) continue;
      const after = layOut(soil, [at(things[0]!, found.place), ...things.slice(1)]);
      expect(found.layout).toEqual(after);
      expect(pushesOut(before, after)).toBe(false);
    }
  });

  it("notices soil that would push a pile through the glass, but lets an old one be", () => {
    const things = [1, 2, 3].map((id) => thing("rock", id, 0.6, 0, 1.6));
    const before = layOut(soil, things);
    expect(before.outside.size).toBe(0);
    const raised = layOut(pullSoil(soil, 0.6, 0, 0.5), things);
    expect(pushesOut(before, raised)).toBe(true);
    expect(pushesOut(raised, raised)).toBe(false);
    expect(pushesOut(raised, before)).toBe(false);
  });
});
