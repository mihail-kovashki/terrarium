import { describe, expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { layOut } from "../src/sim/ground";
import { fitPlacement, nextItem, placeItem, reachOf } from "../src/sim/items";
import { pour } from "../src/sim/layers";
import { deserialize, serialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { fitPlant } from "../src/sim/shapes/fit";
import { pullSoil, SOIL, soilHeight, soilPoint } from "../src/sim/soil";
import { TANK } from "../src/sim/tank";
import { CELL, fromCore, innerRadiusAt, pullIn } from "../src/sim/vessel";
import { VESSELS } from "../src/sim/vessels";
import { levelAt, standingWater } from "../src/sim/water";

const state = newJar("forest", 5, 0, TANK);

describe("every vessel", () => {
  it.each([...VESSELS.values()])("$name has a grid from wall to wall", ({ grid, half, core, innerRadius }) => {
    for (const [count, size, middle] of [[grid.columns, half.x, core.x], [grid.rows, half.z, core.z]] as const) {
      expect(count % 2).toBe(1);
      expect((count - 1) * CELL).toBeCloseTo(2 * size, 9);
      expect(middle + innerRadius).toBeCloseTo(size, 9);
    }
  });
});

describe("the tank", () => {
  it("survives a reload exactly", () => {
    const planted = { ...state, items: [], soil: pullSoil(state.soil, 1.4, -0.5, 0.3) };
    placeItem(planted, nextItem(planted, "rock", { x: 1.2, z: 0.2 }));
    expect(deserialize(serialize(planted), 0)).toEqual({ ok: true, state: planted });
  });

  it("is not what older saves were in", () => {
    const { vessel: _, ...older } = JSON.parse(serialize(newJar("forest", 5, 0)));
    expect(deserialize(JSON.stringify({ ...older, version: 14 }), 0)).toEqual({ ok: true, state: newJar("forest", 5, 0) });
  });

  it("has corners and long straight walls", () => {
    expect(pullIn(TANK, 1.6, 0.1, TANK.innerRadius)).toEqual([1.6, 0.1]);
    const [x, z] = pullIn(TANK, 3, 0.1, TANK.innerRadius);
    expect([x, z]).toEqual([expect.closeTo(TANK.half.x, 9), expect.closeTo(0.1, 9)]);
    expect(fromCore(TANK, TANK.half.x, TANK.half.z)).toBeGreaterThan(TANK.innerRadius);
  });

  it("can be shaped right up to its far ends", () => {
    const raised = pullSoil(state.soil, 1.5, 0.5, 0.35);
    expect(soilHeight(raised, 1.5, 0.5)).toBeGreaterThan(soilHeight(state.soil, 1.5, 0.5) + 0.15);
    expect(Math.max(...raised.heights)).toBeLessThanOrEqual(SOIL.highest);
  });

  it("keeps what is placed inside its glass, also in a corner", () => {
    for (const [x, z] of [[5, 0.1], [0.9, -4], [3, 3], [-3, 2]] as const) {
      const place = fitPlacement(TANK, "rock", { x, z, turn: 1, scale: 1, tilt: null, lift: 0 });
      expect(fromCore(TANK, place.x, place.z)).toBeLessThanOrEqual(TANK.innerRadius);
      expect(Math.abs(place.z)).toBeLessThan(TANK.half.z - 0.2);
      expect(Math.abs(place.x)).toBeLessThan(TANK.half.x - 0.2);
    }
  });

  it("takes layers of sand at its far end", () => {
    const dab = { x: 1.4, z: 0.3, reach: 0.4, strength: 1, seconds: 0.3, level: 0 };
    const { soil, layers } = pour(state, "sand", dab);
    const top = layers[0]!.thickness.indexOf(Math.max(...layers[0]!.thickness));
    const { x, z } = soilPoint(TANK, top);
    expect(Math.hypot(x - 1.4, z - 0.3)).toBeLessThan(0.15);
    const poured = { ...state, soil, layers };
    expect(deserialize(serialize(poured), 0)).toEqual({ ok: true, state: poured });
  });

  it("lets a stone rest on another near the far end", () => {
    const lower = nextItem(state, "rock", { x: 1.3, z: 0, scale: 1.5 });
    const upper = { ...lower, id: 99, scale: 0.6 };
    const things = [lower, upper].map((item) => ({ item, shape: itemShape("rock", item.seed, 0) }));
    const { poses, outside } = layOut(state.soil, things);
    expect(poses.get(99)!.y).toBeGreaterThan(poses.get(lower.id)!.y + 0.1);
    expect(outside.size).toBe(0);
  });

  it("bends leaves along its flat glass", () => {
    const item = nextItem(state, "fern", { x: 0.7, z: 0.75, scale: 1.5 });
    const { positions } = fitPlant(itemShape("fern", item.seed, 1e10), item, { soil: state.soil });
    let furthest = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const y = Math.min(Math.max(soilHeight(state.soil, item.x, item.z) + positions[i + 1]!, 0.2), TANK.rim);
      const over = fromCore(TANK, item.x + positions[i]!, item.z + positions[i + 2]!) - innerRadiusAt(TANK, y);
      furthest = Math.max(furthest, over);
    }
    expect(reachOf(item)).toBeGreaterThan(0);
    expect(furthest).toBe(0);
  });

  it("comes filled, and can be filled almost to the rim or emptied", () => {
    expect(standingWater(state.soil, null, undefined)).toBe(TANK.water);
    expect(standingWater(state.soil, null, 0.5)).toBe(0.5);
    expect(levelAt(state.soil, 1)).toBeGreaterThan(TANK.rim - 0.2);
    expect(standingWater(state.soil, levelAt(state.soil, 0), 0.6)).toBeUndefined();
  });
});
