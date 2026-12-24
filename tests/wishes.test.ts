import { describe, expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { nextItem, turnTowards } from "../src/sim/items";
import { paint, SKIN } from "../src/sim/layers";

const between = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

describe("something with a face", () => {
  const state = newJar("forest", 7, 0);

  it("looks at whoever puts it down, from every side, and never quite the same", () => {
    const turns = [0, 1.5, 3, -2].map((side, i) => between(turnTowards({ model: "ornament-mouse-scarf", seed: i }, side)!, side));
    for (const turn of turns) expect(Math.abs(turn)).toBeLessThanOrEqual(0.35);
    expect(new Set(turns).size).toBe(4);
  });

  it("is a figure or a house, and not a stone or a plant", () => {
    expect(turnTowards({ model: "ornament-door-round", seed: 1 }, 0)).toBeDefined();
    expect(turnTowards({ model: "ornament-block-a", seed: 1 }, 0)).toBeUndefined();
    expect(turnTowards(nextItem(state, "fern"), 0)).toBeUndefined();
  });
});

describe("the rim of what is painted", () => {
  /** How deep it is from the rim inwards, after one stroke. */
  const rimAfter = (strength: number, step: number): number[] => {
    let bed: Parameters<typeof paint>[0] = { ...newJar("forest", 7, 0), layers: [], scatter: [], lines: [], furrows: [] };
    for (let x = -0.7; x <= 0.7; x += step) bed = paint(bed, "white-sand", { x, z: 0, reach: 0.4, strength, seconds: 0.017, level: 0 });
    const { columns } = bed.soil.vessel.grid;
    const across = Array.from({ length: columns }, (_, row) => bed.layers[0]!.thickness[row * columns + 24]!);
    return across.filter((depth) => depth > 0).slice(0, 6);
  };

  it.each([[0.2, 0.02], [0.2, 0.05], [0.5, 0.02], [0.5, 0.05], [1, 0.02], [1, 0.05]])("is one short, even slope, painted with strength %f in steps of %f", (strength, step) => {
    const rim = rimAfter(strength, step);
    const slope = rim.filter((depth) => depth > SKIN * 0.05 && depth < SKIN * 0.97);
    // At once it would show the grid, and slowly it would be ragged.
    expect(slope.length).toBeGreaterThanOrEqual(3);
    expect(rim[4]).toBeCloseTo(SKIN, 3);
  });
});
