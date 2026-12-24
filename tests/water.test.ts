import { describe, expect, it } from "vitest";
import { History, waterChange } from "../src/sim/history";
import { deserialize, serialize } from "../src/sim/save";
import type { Shape } from "../src/sim/shapes/shape";
import { SPECIES } from "../src/sim/species";
import { createSoil, pullSoil, SOIL, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { innerRadiusAt } from "../src/sim/vessel";
import { VESSELS } from "../src/sim/vessels";
import { DRY, levelAt, partOf, reachWater, standingWater, waterRange } from "../src/sim/water";

/** A hollow on one side and a hill on the other. */
const shaped = pullSoil(pullSoil(createSoil(4), -0.4, 0, -0.3), 0.5, 0, 0.3);

describe("the level of the water", () => {
  it("is the landscape's until the player sets one, and they can also choose none", () => {
    expect(standingWater(shaped, null, undefined)).toBeUndefined();
    expect(standingWater(shaped, null, 0.6)).toBe(0.6);
    expect(standingWater(shaped, 0.5, 0.6)).toBe(0.5);
    expect(standingWater(shaped, DRY, 0.6)).toBeUndefined();
  });

  it("goes from none past the highest ground to a full jar", () => {
    expect(levelAt(shaped, 0)).toBe(DRY);
    const { low, high, full } = waterRange(shaped);
    expect(low).toBeGreaterThanOrEqual(SOIL.lowest);
    expect(levelAt(shaped, 0.01)).toBeGreaterThan(low);
    expect(levelAt(shaped, 0.65)).toBeCloseTo(high, 3);
    expect(levelAt(shaped, 1)).toBeCloseTo(full, 3);
    expect(full).toBeGreaterThan(1.8);
    expect(full).toBeLessThan(shaped.vessel.rim);
    expect(high).toBeLessThan(soilHeight(shaped, 0.5, 0));
  });

  it("stays inside every vessel", () => {
    for (const vessel of VESSELS.values()) {
      const { high, full } = waterRange(createSoil(3, vessel));
      expect(full, vessel.name).toBeGreaterThan(high);
      expect(innerRadiusAt(vessel, full), vessel.name).toBeGreaterThan(vessel.innerRadius - 0.01);
    }
  });

  it("still fills a jar with a level bed", () => {
    const flat = { ...shaped, heights: shaped.heights.map(() => 0.5) };
    expect(levelAt(flat, 1)).toBeGreaterThan(0.6);
  });

  it("finds its place on the slider again", () => {
    for (const part of [0.1, 0.5, 0.65, 0.8, 1]) expect(partOf(shaped, levelAt(shaped, part))).toBeCloseTo(part, 2);
    expect(partOf(shaped, undefined)).toBe(0);
    expect(partOf(shaped, 3)).toBe(1);
  });

  it("is saved, and absent from jars made before there was water", () => {
    const state = { ...createJar(1, 0), water: 0.61 };
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
    const old = JSON.parse(serialize(state));
    old.version = 10;
    delete old.water;
    expect(deserialize(JSON.stringify(old), 0)).toEqual({ ok: true, state: { ...state, water: null } });
  });

  it("can be undone without touching anything else", () => {
    const state = createJar(1, 0);
    const { soil } = state;
    const history = new History();
    state.water = 0.6;
    history.record(waterChange(null, 0.6));
    history.undo(state);
    expect(state.water).toBeNull();
    history.redo(state);
    expect(state.water).toBe(0.6);
    expect(state.soil).toBe(soil);
  });
});

describe("floating leaves", () => {
  const { grow, floats } = SPECIES.get("water-lily")!;
  const lily = grow(3, 1, 0);
  const heights = (shape: Pick<Shape, "positions">) => [...shape.positions].filter((_, i) => i % 3 === 1);
  /** How many points lie within a finger's breadth of a height. */
  const lying = (shape: Pick<Shape, "positions">, at: number) => heights(shape).filter((y) => Math.abs(y - at) < 0.03).length;

  it.each([0.05, 0.3])("lie on water %d deep", (depth) => {
    expect(lying(reachWater(lily, floats!, depth), depth)).toBeGreaterThan(heights(lily).length / 2);
  });

  it("lie on the ground out of the water", () => {
    const ashore = heights(reachWater(lily, floats!, -0.2));
    expect(ashore.filter((y) => y < 0.05).length).toBeGreaterThan(ashore.length / 2);
  });

  it("leave the plant itself as it was, with its foot in the ground", () => {
    const before = lily.positions.slice();
    const deep = reachWater(lily, floats!, 0.4);
    expect(lily.positions).toEqual(before);
    expect(Math.min(...heights(deep))).toBe(Math.min(...heights(lily)));
    expect(reachWater(lily, floats!, floats!).positions).toEqual(before);
  });
});
