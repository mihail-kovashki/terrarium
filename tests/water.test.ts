import { describe, expect, it } from "vitest";
import { groundHeight, layOut } from "../src/sim/ground";
import { History, waterChange } from "../src/sim/history";
import { nextItem } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { createSoil, pullSoil, SOIL, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { DRY, floatingGround, levelAt, partOf, standingWater, waterRange } from "../src/sim/water";

/** A hollow on one side and a hill on the other. */
const shaped = pullSoil(pullSoil(createSoil(4), -0.4, 0, -0.3), 0.5, 0, 0.3);

describe("the level of the water", () => {
  it("is the landscape's until the player sets one, and they can also choose none", () => {
    expect(standingWater(null, undefined)).toBeUndefined();
    expect(standingWater(null, 0.6)).toBe(0.6);
    expect(standingWater(0.5, 0.6)).toBe(0.5);
    expect(standingWater(DRY, 0.6)).toBeUndefined();
  });

  it("goes from none to just under the highest ground", () => {
    expect(levelAt(shaped, 0)).toBe(DRY);
    const { low, high } = waterRange(shaped);
    expect(low).toBeGreaterThanOrEqual(SOIL.lowest);
    expect(levelAt(shaped, 0.01)).toBeGreaterThan(low);
    expect(levelAt(shaped, 1)).toBeCloseTo(high, 3);
    expect(high).toBeLessThan(soilHeight(shaped, 0.5, 0));
  });

  it("still fills a jar with a level bed", () => {
    const flat = shaped.map(() => 0.5);
    expect(levelAt(flat, 1)).toBeGreaterThan(0.6);
  });

  it("finds its place on the slider again", () => {
    for (const part of [0.1, 0.5, 1]) expect(partOf(shaped, levelAt(shaped, part))).toBeCloseTo(part, 2);
    expect(partOf(shaped, undefined)).toBe(0);
    expect(partOf(shaped, 2)).toBe(1);
  });

  it("is saved, and absent from jars made before there was water", () => {
    const state = { ...createJar(1, 0), water: 0.61 };
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
    const old = JSON.parse(serialize(state));
    old.version = 9;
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

describe("what floats", () => {
  const level = 0.55;

  it("lies level on the water, and on the ground where that stands out", () => {
    const ground = floatingGround({ soil: shaped }, level).afloat;
    expect(groundHeight(ground, -0.4, 0)).toBeCloseTo(level, 6);
    expect(groundHeight(ground, -0.5, 0.1)).toBeCloseTo(level, 6);
    expect(groundHeight(ground, 0.5, 0)).toBeCloseTo(soilHeight(shaped, 0.5, 0), 6);
  });

  it("is not lifted by a rock beside it, but can lie on one that stands out", () => {
    const state = createJar(1, 0);
    const item = nextItem(state, "rock", { x: -0.4, z: 0, scale: 0.6 });
    const { ground } = layOut(shaped, [{ item, shape: itemShape("rock", item.seed, 0) }]);
    const top = groundHeight(ground, -0.4, 0);
    expect(groundHeight(floatingGround(ground, top + 0.1).ashore, -0.4, 0)).toBeCloseTo(top + 0.1, 5);
    const low = floatingGround(ground, top - 0.1);
    expect(groundHeight(low.ashore, -0.4, 0)).toBeCloseTo(top, 1);
    expect(groundHeight(low.afloat, -0.4, 0)).toBeCloseTo(top - 0.1, 5);
  });
});
