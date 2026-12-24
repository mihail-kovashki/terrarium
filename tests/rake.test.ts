import { describe, expect, it, vi } from "vitest";
import { createRake } from "../src/app/rake";
import { dabBed, pour, type Bed } from "../src/sim/layers";
import { beginFurrow, createRaked, drawTo, RAKE, wipeFurrows, type Furrow } from "../src/sim/rake";
import { deserialize, serialize } from "../src/sim/save";
import { createSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const soil = createSoil(1);
const { vessel } = soil;
const straight = (z: number): Furrow => drawTo(vessel, beginFurrow({ x: -0.6, z }), { x: 0.6, z }, []);
const dab = { x: 0, z: 0, reach: 0.25, strength: 0.5, seconds: 0.1, level: 0 };

describe("the rake", () => {
  it("leaves as many valleys as it has tines", () => {
    const field = createRaked(vessel);
    field.follow([straight(0)]);
    const column = Math.floor(field.columns / 2);
    const heights = Array.from({ length: field.rows }, (_, row) => field.cells[(row * field.columns + column) * 4 + 2]!);
    const valleys = heights.filter((height, i) => height < -0.5 && height <= heights[i - 1]! && height < heights[i + 1]!);
    expect(valleys).toHaveLength(RAKE.tines);
  });

  it("comes to the same whether it is drawn at once or bit by bit", () => {
    const whole = [straight(0.3), drawTo(vessel, straight(0), { x: 0.2, z: 0.7 }, [])];
    const [once, slowly] = [createRaked(vessel), createRaked(vessel)];
    once.follow(whole);
    slowly.follow([whole[0]!]);
    for (let i = 2; i <= whole[1]!.length; i += 2) slowly.follow([whole[0]!, whole[1]!.slice(0, i)]);
    expect(slowly.cells).toEqual(once.cells);
    once.follow([]);
    expect(once.cells.every((value) => value === 0)).toBe(true);
  });

  it("goes around a stone, and stays inside the glass", () => {
    const stone = { x: 0, z: 0.02, radius: 0.2 };
    let furrow = beginFurrow({ x: -0.8, z: 0 });
    for (let x = -0.8; x <= 2; x += 0.05) furrow = drawTo(vessel, furrow, { x, z: 0 }, [stone]);
    for (let i = 0; i < furrow.length; i += 2) {
      expect(Math.hypot(furrow[i]! - stone.x, furrow[i + 1]! - stone.z)).toBeGreaterThan(stone.radius + RAKE.wide);
      expect(Math.hypot(furrow[i]!, furrow[i + 1]!)).toBeLessThan(vessel.innerRadius);
    }
    expect(furrow.at(-2)).toBeGreaterThan(0.7);
  });

  it("comes to rest where stones hold it up, instead of going to and fro", () => {
    const stones = [
      { x: 0.496, z: 0.562, radius: 0.228 },
      { x: 0.273, z: -0.298, radius: 0.142 },
    ];
    const hand = { x: 0.582, z: 0.608 };
    const furrow = drawTo(vessel, beginFurrow({ x: 0.149, z: -0.535 }), hand, stones);
    expect(furrow.length / 2).toBeLessThan(80);
    expect(drawTo(vessel, furrow, hand, stones)).toBe(furrow);
  });

  it("is wiped away where the ground is worked on, and nowhere else", () => {
    const bed: Bed = { soil, layers: [], scatter: [], lines: [], furrows: [straight(0), straight(0.8)], trails: [] };
    for (const after of [dabBed(bed, "smooth", dab), pour(bed, "sand", dab)]) {
      expect(after.furrows).toHaveLength(3);
      expect(after.furrows[2]).toBe(bed.furrows[1]);
    }
    expect(wipeFurrows(bed.furrows, { x: 0, z: -0.8, reach: 0.2 })).toBe(bed.furrows);
  });

  it("is one step, and forgets what later lines have covered", () => {
    let bed: Bed = { soil, layers: [], scatter: [], lines: [], furrows: [], trails: [] };
    const field = createRaked(vessel);
    const finish = vi.fn();
    const rake = createRake({
      bed: () => bed,
      change: (next) => void (bed = next),
      moved: () => {},
      finish,
      stones: () => [],
      seen: (furrows) => (field.follow(furrows), field.seen()),
    });
    const pull = () => {
      rake.press({ x: -0.6, z: 0 });
      rake.move({ x: 0.6, z: 0 });
      rake.settle();
    };
    pull();
    pull();
    expect(finish).toHaveBeenCalledTimes(2);
    expect(bed.furrows).toHaveLength(1);
    rake.press({ x: 0, z: 0.5 });
    rake.settle();
    expect(finish).toHaveBeenCalledTimes(2);
    const before = bed;
    rake.press({ x: 0, z: 0.5 });
    rake.move({ x: 0.5, z: 0.5 });
    rake.cancel();
    expect(bed).toBe(before);
  });

  it("is saved with the jar", () => {
    const jar = { ...createJar(1, 0), furrows: [straight(0.1)], trails: [] };
    const read = deserialize(serialize(jar), 0);
    expect(read.ok && read.state.furrows).toEqual(jar.furrows);
  });
});
