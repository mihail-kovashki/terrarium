import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { creeperOf, creepOver } from "../src/sim/creep";
import { DAY_MS, growthAt, letAge, looksAge, MATURE_MS, stageAt, trimPlant, YEAR_MS } from "../src/sim/growth";
import { itemShape } from "../src/sim/shapes";
import { fitPlant } from "../src/sim/shapes/fit";
import { createSoil } from "../src/sim/soil";
import { SPECIES } from "../src/sim/species";
import type { Item } from "../src/sim/items";

const TREES = ["birch", "pine", "maple", "apple", "cherry", "willow", "olive", "acacia"];
const SEEDING = ["cornflower", "crocus", "edelweiss", "meadow-daisy", "poppy", "thrift"];
const OLD = ["fern", "bronze-fern", "moss", "vine", "saguaro", "cactus", "succulent", ...SEEDING, ...TREES];

afterEach(() => letAge(false));

const ITEM: Item = { id: 1, group: null, kind: "rock", seed: 5, x: 0, z: 0, turn: 0, scale: 1, age: 0, trim: null, put: null, cut: null, snips: [], model: null, moss: 0, tilt: null, lift: 0 };

/** Every number of a shape, as text, because comparing long lists one by one is slow. */
const print = (kind: string, age: number): string => {
  const { positions, normals, colors, indices } = itemShape(kind, 3, age);
  return [positions, normals, colors, indices].map((list) => list.join()).join(";");
};

it("changes nothing until it is switched on", () => {
  for (const age of [0, DAY_MS, MATURE_MS, YEAR_MS]) expect(stageAt(age)).toBe(growthAt(age));
  for (const kind of OLD) expect(print(kind, YEAR_MS) === print(kind, MATURE_MS), kind).toBe(true);
});

describe("a year in the jar", () => {
  beforeEach(() => letAge(true));

  it("goes on slowly from two weeks to a year, and then stops", () => {
    const stages = [MATURE_MS, MATURE_MS + DAY_MS, 90 * DAY_MS, 200 * DAY_MS, YEAR_MS].map(stageAt);
    expect(stages[0]).toBe(1);
    expect(stages[1]! - 1).toBeLessThan(0.01);
    expect(stages.at(-1)).toBe(2);
    expect([...stages].sort((a, b) => a - b)).toEqual(stages);
    expect(stageAt(YEAR_MS * 9)).toBe(2);
  });

  it.each(OLD)("leaves the first two weeks of %s as they are", (kind) => {
    const shapes = () => [0, DAY_MS, MATURE_MS].map((age) => print(kind, age));
    const now = shapes();
    letAge(false);
    expect(shapes()).toEqual(now);
  });

  it.each(OLD)("lets %s grow old without a jump, into a sound shape", (kind) => {
    const top = (age: number) => itemShape(kind, 3, age).positions.reduce((most, value, i) => (i % 3 === 1 ? Math.max(most, value) : most), 0);
    expect(Math.abs(top(MATURE_MS + DAY_MS / 24) - top(MATURE_MS))).toBeLessThan(0.005);
    for (const age of [90 * DAY_MS, YEAR_MS]) {
      const { positions, normals, indices } = itemShape(kind, 3, age);
      expect(positions.every(Number.isFinite) && normals.every(Number.isFinite)).toBe(true);
      expect(indices.every((at) => at < positions.length / 3)).toBe(true);
      expect(print(kind, age)).toBe(print(kind, age));
    }
    expect(print(kind, YEAR_MS)).not.toBe(print(kind, MATURE_MS));
  });

  it("leaves every other plant as it is", () => {
    for (const [kind, { grow }] of SPECIES) if (!OLD.includes(kind)) expect(grow.length, kind).toBeLessThan(3);
  });

  it("shows a good part of it in the first two months, and lets old moss start cushions around it", () => {
    expect(stageAt(60 * DAY_MS)).toBeGreaterThan(1.35);
    const cushions = (age: number) => {
      const { anchors } = itemShape("moss", 3, age);
      const middles = new Set<string>();
      // Stalks have their anchor above the ground.
      for (let i = 0; i < anchors!.length; i += 3) if (anchors![i + 1] === 0) middles.add(`${anchors![i]},${anchors![i + 2]}`);
      return middles.size;
    };
    expect(cushions(60 * DAY_MS)).toBeGreaterThan(cushions(MATURE_MS));
    expect(cushions(YEAR_MS)).toBe(cushions(MATURE_MS) + 7);
  });

  it.each(SEEDING)("lets %s seed itself without moving the plant", (kind) => {
    const [young, old] = [MATURE_MS, 60 * DAY_MS].map((age) => itemShape(kind, 3, age));
    expect(old!.positions.length).toBeGreaterThan(young!.positions.length);
    expect(old!.own).toBe(young!.positions.length / 3);
    const ground = { soil: createSoil(3) };
    const item = { ...ITEM, kind, x: 0.45, z: 0.2 };
    const [before, after] = [young!, old!].map((shape) => fitPlant(shape, item, ground).positions);
    expect(after!.subarray(0, before!.length).join() === before!.join()).toBe(true);
  });

  it("can be undone by trimming", () => {
    const fern: Item = { ...ITEM, kind: "fern", age: YEAR_MS };
    trimPlant(fern, 0.1);
    expect(stageAt(looksAge(fern))).toBeCloseTo(0.9, 5);
  });
});

describe("creeping moss", () => {
  beforeEach(() => letAge(true));
  const stone = (kind: string) => ({ item: { ...ITEM, kind }, shape: itemShape("rock", 5, 0) });
  const pose = { y: 0, up: [0, 1, 0] as [number, number, number] };
  const creep = (kind: string, x: number, age: number) => creepOver(stone(kind), pose, [creeperOf(x, 0, 0, age, 1)]);

  it("comes from old moss close by, and grows with its age", () => {
    expect(creep("rock", 0.4, MATURE_MS)).toBeUndefined();
    const [early, late] = [creep("rock", 0.4, 60 * DAY_MS)!, creep("rock", 0.4, YEAR_MS)!];
    const sum = (moss: Float32Array) => moss.reduce((a, b) => a + b, 0);
    expect(sum(late)).toBeGreaterThan(sum(early));
    expect(Math.max(...late)).toBeLessThan(0.8);
  });

  it("does not reach far stones, and leaves ornaments alone", () => {
    expect(creep("rock", 2, YEAR_MS)).toBeUndefined();
    expect(creep("ornament", 0.4, YEAR_MS)).toBeUndefined();
  });
});
