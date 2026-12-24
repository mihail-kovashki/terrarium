import { describe, expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { nextItem, turnTowards } from "../src/sim/items";
import { paint, SKIN } from "../src/sim/layers";
import { CELL } from "../src/sim/vessel";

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
  it("is short and even after one stroke, so that it isn't ragged", () => {
    let bed = { ...newJar("forest", 7, 0), layers: [], scatter: [], lines: [], furrows: [] } as Parameters<typeof paint>[0];
    for (let i = 0; i <= 30; i++) bed = paint(bed, "white-sand", { x: -0.6 + i * 0.04, z: 0, reach: 0.4, strength: 0.5, seconds: 0.03, level: 0 });
    const { columns } = bed.soil.vessel.grid;
    const across = Array.from({ length: columns }, (_, row) => bed.layers[0]!.thickness[row * columns + 24]!);
    expect(Math.max(...across)).toBeCloseTo(SKIN, 2);
    // From nothing to half of its depth.
    const fringe = across.filter((depth) => depth > 0 && depth < SKIN / 2).length / 2;
    expect(fringe * CELL).toBeLessThan(0.16);
  });
});
