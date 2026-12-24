import { describe, expect, it } from "vitest";
import { fitsSeason, sayNews } from "../src/app/findWords";
import { landscapeOf, newJar, waterOf } from "../src/landscape";
import { FINDS, live, stays, type Climate } from "../src/sim/finds";
import { DAY_MS, grow } from "../src/sim/growth";
import { nextItem, placeItem, reachOf } from "../src/sim/items";
import { SEASONS, type SeasonName } from "../src/sim/season";
import { deserialize, serialize } from "../src/sim/save";
import { findShape } from "../src/sim/shapes/found";
import { soilHeight } from "../src/sim/soil";
import type { JarState } from "../src/sim/state";
import { fromCore } from "../src/sim/vessel";
import { standingWater } from "../src/sim/water";

const ALL: Climate = Object.fromEntries(FINDS.map((name) => [name, 1]));

function planted(seed = 5): JarState {
  const jar = newJar("forest", seed, 0);
  const put = (kind: string, x: number, z: number) => placeItem(jar, { ...nextItem(jar, kind, { x, z }), ...(kind === "rock" ? {} : { age: 9 * DAY_MS }) });
  put("rock", 0, -0.2);
  put("fern", 0.5, 0.2);
  put("saguaro", -0.6, 0.2);
  put("birch", 0.1, 0.6);
  put("pine", -0.35, -0.6);
  return jar;
}

describe("what comes by itself", () => {
  it("brings something within the first day", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const jar = planted(seed);
      grow(jar, DAY_MS);
      expect(live(jar, ALL, undefined).length, `seed ${seed}`).toBeGreaterThan(0);
    }
  });

  it("leaves everything the player placed as it was", () => {
    const jar = planted();
    grow(jar, 30 * DAY_MS);
    const before = JSON.stringify([jar.items, jar.soil, jar.nextId, jar.scatter]);
    live(jar, ALL, undefined);
    expect(jar.finds.length).toBeGreaterThan(0);
    expect(JSON.stringify([jar.items, jar.soil, jar.nextId, jar.scatter])).toBe(before);
  });

  it("stays few, off the glass and out of the way", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const jar = planted(seed);
      for (let day = 0; day < 60; day++) {
        grow(jar, DAY_MS);
        live(jar, ALL, undefined);
        expect(jar.finds.length).toBeLessThanOrEqual(6);
        for (const { what, x, z } of jar.finds) {
          if (what === "bloom") continue;
          expect(fromCore(jar.soil.vessel, x, z)).toBeLessThan(jar.soil.vessel.innerRadius);
          for (const item of jar.items) expect(Math.hypot(item.x - x, item.z - z)).toBeGreaterThan(reachOf(item) * 0.95);
        }
      }
    }
  });

  it("has the same things there however often the jar was opened in a day", () => {
    const [once, often] = [planted(), planted()];
    grow(once, DAY_MS);
    live(once, ALL, undefined);
    for (let i = 0; i < 24; i++) {
      grow(often, DAY_MS / 24);
      live(often, ALL, undefined);
    }
    expect(often.finds.map(({ born }) => born)).toEqual(once.finds.map(({ born }) => born));
    // Asked again, nothing new has happened.
    expect(live(once, ALL, undefined)).toEqual([]);
  });

  it("comes back from a save, and goes in its own time while a shoot stays", () => {
    const jar = planted();
    grow(jar, 3 * DAY_MS);
    live(jar, ALL, undefined);
    const opened = deserialize(serialize(jar), 0);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.state.finds).toEqual(jar.finds);
    const [find] = jar.finds;
    expect(stays({ ...find!, what: "shoot" }, 1000 * DAY_MS)).toBe(true);
    expect(stays({ ...find!, what: "mushrooms" }, find!.born + 6 * DAY_MS)).toBe(false);
  });

  it("does nothing in an empty jar", () => {
    const jar = newJar("forest", 5, 0);
    grow(jar, 20 * DAY_MS);
    expect(live(jar, ALL, undefined)).toEqual([]);
  });

  it("has a shape for everything", () => {
    for (const what of FINDS) {
      const plant = { mushrooms: "brown-mushroom", shoot: "fern", flower: "crocus" }[what as string] ?? null;
      const { positions } = findShape({ what, plant, by: 1, x: 0, z: 0, seed: 7, born: 0 }, "birch", 1);
      expect(positions.length).toBeGreaterThan(50);
      expect(positions.every(Number.isFinite)).toBe(true);
      expect(Math.max(...positions)).toBeLessThan(0.5);
    }
  });
});

it("says what came in one sentence", () => {
  const { items } = planted();
  const find = (what: "mushrooms" | "bloom" | "snail", by: number) => ({ what, by, plant: null, x: 0, z: 0, seed: 1, born: 0 });
  expect(sayNews({ everything: false }, find("mushrooms", 1), items, true)).toBe("While you were away, mushrooms came up beside a stone.");
  expect(sayNews({ everything: false }, find("bloom", 3), items, false)).toBe("Meanwhile, the column cactus came into flower.");
  expect(sayNews({ change: { id: 3, did: "taller" }, everything: false }, find("bloom", 3), items, true)).toBe("While you were away, the column cactus grew taller and came into flower.");
  expect(sayNews({ everything: false }, undefined, items, true)).toBeUndefined();
});

it("brings mushrooms to old wood and not to a stone, when what was built decides", () => {
  const jar = (kinds: readonly string[]) => {
    const state = newJar("forest", 9, 0);
    kinds.forEach((kind, i) => placeItem(state, nextItem(state, kind, { x: Math.cos(i * 2.1) * 0.5, z: Math.sin(i * 2.1) * 0.5 })));
    state.age = 20 * DAY_MS;
    return state;
  };
  const wood = jar(["rock", "wood", "rock"]);
  const found = live(wood, { mushrooms: 1 }, undefined, { misted: false });
  expect(found.length).toBeGreaterThan(0);
  expect(found.every(({ by }) => by === wood.items[1]!.id)).toBe(true);
  expect(live(jar(["rock", "rock"]), { mushrooms: 1 }, undefined, { misted: false })).toEqual([]);
});

it("lets only what fits the season come by itself", () => {
  const came = (season: SeasonName) => {
    const all = Array.from({ length: 60 }, (_, seed) => {
      const jar = planted(seed + 1);
      placeItem(jar, { ...nextItem(jar, "cherry", { x: -0.2, z: 0.55 }), age: 14 * DAY_MS });
      grow(jar, 4 * DAY_MS);
      return live(jar, ALL, undefined, undefined, true, season).map(({ what, by }) => ({ what, on: jar.items.find(({ id }) => id === by)!.kind }));
    }).flat();
    return { what: [...new Set(all.map(({ what }) => what))].sort(), petals: all.some(({ what, on }) => what === "leaves" && on === "cherry") };
  };
  const [spring, summer, autumn, winter] = SEASONS.map(came);
  // There is no water in this jar.
  expect(summer!.what).toEqual(FINDS.filter((what) => what !== "clam").sort());
  expect(spring!.what).not.toContain("acorn");
  expect(autumn!.what).toEqual(["acorn", "cone", "feather", "leaves", "mushrooms", "shell", "shoot", "snail"]);
  expect([summer!.petals, autumn!.petals]).toEqual([true, false]);
  expect(winter!.what).toEqual(["acorn", "cone", "feather", "shell", "shoot"]);
  expect(SEASONS.filter((season) => fitsSeason({ id: 1, did: "flowered" }, season))).toEqual(["spring", "summer", "autumn"]);
});

it("lets nothing but water plants, snails and shells come up in the water, and clams only there", () => {
  const wet = new Set<string>();
  const dry = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const jar = newJar("lighthouse-dusk", seed, 0);
    const water = standingWater(jar.soil, null, waterOf(landscapeOf("lighthouse-dusk")))!;
    // One thing on the rock and one far out in the water.
    placeItem(jar, nextItem(jar, "ornament", { x: 0.05, z: -0.2 }));
    placeItem(jar, nextItem(jar, "ornament", { x: 0.1, z: 0.62 }));
    for (let day = 0; day < 10; day++) {
      jar.age += DAY_MS;
      live(jar, { ...ALL, flowers: ["thrift"] }, water);
    }
    for (const { what, x, z } of jar.finds) (soilHeight(jar.soil, x, z) < water ? wet : dry).add(what);
  }
  expect([...wet].sort()).toEqual(["clam", "shell", "snail"]);
  expect(dry.has("clam")).toBe(false);
  expect(dry.has("flower")).toBe(true);
});
