import { describe, expect, it } from "vitest";
import { landscapeOf, newJar, waterOf } from "../src/landscape";
import { spreadsIn } from "../src/render/spread";
import { DAY_MS } from "../src/sim/growth";
import { nextItem, placeItem, type Item } from "../src/sim/items";
import { spreadOf } from "../src/sim/spread";
import { surfaceOf, layOutItems } from "../src/sim/surface";
import { soilHeight } from "../src/sim/soil";
import type { JarState } from "../src/sim/state";
import { fromCore } from "../src/sim/vessel";

const water = waterOf(landscapeOf("mossy-forest"));
function jarOf(days: number, seed = 5): JarState {
  const jar = newJar("mossy-forest", seed, 0);
  for (const [kind, x, z] of [["fern", -0.4, 0.3], ["birch", 0.5, 0.4], ["rock", 0.1, -0.5], ["fern", 0.2, 0.6], ["moss", -0.5, -0.3]] as const) {
    placeItem(jar, { ...nextItem(jar, kind, { x, z }), seed: seed * 100 + jar.items.length, age: kind === "rock" ? 0 : days * DAY_MS } as Item);
  }
  return jar;
}
const flowers = (jar: JarState) => spreadOf(jar.items, { ...surfaceOf(layOutItems(jar.soil, jar.items, water), jar.items), soil: jar.soil, layers: jar.layers, trails: jar.trails, water });
const spots = (jar: JarState) => flowers(jar).map(({ x, z }) => `${x} ${z}`);

describe("small flowers around grown plants", () => {
  it("leave a young jar alone, and come a few at a time from the second week to the fifth", () => {
    expect(flowers(jarOf(6))).toEqual([]);
    const many = [10, 14, 18, 22, 28].map((days) => flowers(jarOf(days)).length);
    for (let i = 1; i < many.length; i++) expect(many[i]!, many.join()).toBeGreaterThan(many[i - 1]!);
    expect(flowers(jarOf(400)).length).toBeLessThanOrEqual(9 * 42);
    expect(flowers(jarOf(400))).toEqual(flowers(jarOf(60)));
  });

  it("never go again while the jar grows", () => {
    for (let seed = 1; seed <= 6; seed++) {
      let before: string[] = [];
      for (let day = 7; day < 40; day += 3) {
        // Plants that grow don't lift the ground, and only that could cover one.
        const now = spots(jarOf(day, seed));
        expect(before.filter((spot) => !now.includes(spot)), `seed ${seed}, day ${day}`).toEqual([]);
        before = now;
      }
    }
  });

  it("keep to dry ground inside the glass", () => {
    const jar = jarOf(60);
    for (const { x, z } of flowers(jar)) {
      expect(fromCore(jar.soil.vessel, x, z)).toBeLessThan(jar.soil.vessel.innerRadius);
      if (water !== undefined) expect(soilHeight(jar.soil, x, z)).toBeGreaterThan(water);
    }
  });

  it("stay away from a path and from sand", () => {
    const jar = jarOf(60);
    const { x, z } = flowers(jar)[0]!;
    jar.trails = [{ at: 0, places: [x, z] }];
    expect(flowers(jar).every((one) => Math.hypot(one.x - x, one.z - z) >= 0.09)).toBe(true);
  });

  it("grow where there is soil, and not in sand, snow or a cave", () => {
    for (const name of ["mossy-forest", "forest", "wildflower-meadow"]) expect(spreadsIn(landscapeOf(name)), name).toBe(true);
    for (const name of ["dry-sands", "frozen-lake", "sunken-reef", "raked-garden"]) expect(spreadsIn(landscapeOf(name)), name).toBe(false);
  });
});
