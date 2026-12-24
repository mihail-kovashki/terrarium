import type { SeasonName } from "../src/sim/season";
import { expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { DAY_MS, grow, MATURE_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import type { Vec3 } from "../src/sim/shapes/shape";
import type { JarState } from "../src/sim/state";
import { layOutItems, surfaceOf } from "../src/sim/surface";
import { feetOf, perchOn, restAt, visitorsOf, type Visitor } from "../src/sim/visitors";
import { detour, lay, standOn, stepAside, walkAt } from "../src/sim/walk";

const PLANTING = [
  ["wood", 0.2, 0.05],
  ["rock", -0.45, -0.3],
  ["moss", -0.4, 0.35],
  ["moss", 0.45, 0.45],
  ["moss", 0, 0.7],
  ["fern", 0.2, -0.6],
  ["fern", -0.75, 0],
  ["fern", 0.8, 0.1],
  ["grass", 0.6, -0.4],
] as const;

function planted(seed: number, age = MATURE_MS): JarState {
  const state = newJar("forest", seed, 0);
  for (const [kind, x, z] of PLANTING) placeItem(state, nextItem(state, kind, { x, z }));
  grow(state, age);
  return state;
}

const NOON = DAY_MS / 2;
const kinds = (visitors: Visitor[]) => visitors.map(({ kind }) => kind).join();

it("has the same visitors in the same places all day, and changes nothing in the jar", () => {
  const state = planted(5);
  const before = JSON.stringify(state);
  const noon = visitorsOf(state, 6, NOON);
  expect(JSON.stringify(state)).toBe(before);
  expect(visitorsOf(planted(5), 6, NOON)).toEqual(noon);

  grow(state, 6 * 3_600_000);
  state.view.azimuth = 2;
  // What is planted today is noticed tomorrow.
  placeItem(state, nextItem(state, "fern", { x: 0, z: 0.1 }));
  expect(visitorsOf(state, 6, NOON + 6 * 3_600_000)).toEqual(noon);
});

it("differs from day to day and from jar to jar, with quiet days in between", () => {
  const state = planted(5);
  const days = Array.from({ length: 24 }, (_, day) => kinds(visitorsOf(state, day, 0)));
  expect(new Set(days).size).toBeGreaterThan(4);
  expect(days).toContain("");
  for (const kind of ["snail", "beetle", "moth"]) expect(days.join()).toContain(kind);
  const other = planted(6);
  expect(Array.from({ length: 12 }, (_, day) => kinds(visitorsOf(other, day, 0)))).not.toEqual(days.slice(0, 12));
}, 30_000);

it("leaves an empty jar and one planted just now alone", () => {
  for (let day = 0; day < 30; day++) {
    expect(visitorsOf(newJar("forest", 3, 0), day, 0)).toEqual([]);
    expect(visitorsOf(planted(3, 0), day, 0)).toEqual([]);
  }
});

it("follows what is planted", () => {
  const jar = (kinds: string[]) => {
    const state = newJar("forest", 5, 0);
    placeItem(state, nextItem(state, "rock", { x: 0, z: -0.5 }));
    kinds.forEach((kind, i) => placeItem(state, nextItem(state, kind, { x: Math.cos(i) * 0.7, z: Math.sin(i) * 0.7 })));
    grow(state, MATURE_MS);
    return new Set(Array.from({ length: 30 }, (_, day) => visitorsOf(state, day, 0).map(({ kind }) => kind)).flat());
  };
  expect([...jar(["cactus", "cactus", "cactus", "agave"])]).not.toContain("snail");
  expect([...jar(["reed", "reed", "water-lily", "lotus"])]).toContain("damselfly");
  expect([...jar(["moss", "moss", "fern", "fern"])].sort()).toEqual(["beetle", "moth", "snail"]);
  expect([...jar(["grass", "grass", "birch", "grass"])]).toEqual(expect.arrayContaining(["ladybird", "butterfly"]));
}, 30_000);

it("keeps walkers on the ground, inside the glass and slow", () => {
  const state = planted(5);
  const surface = surfaceOf(layOutItems(state.soil, state.items), state.items);
  const found = new Set<string>();
  for (let day = 0; day < 12; day++) {
    for (const visitor of visitorsOf(state, day, 0)) {
      if (!("walk" in visitor)) continue;
      found.add(visitor.kind);
      const way = lay(surface, detour(JAR, visitor.walk.loop, feetOf(state.items)));
      expect(way).toHaveLength(visitor.walk.loop.length);
      const stands: { at: Vec3; walking: boolean }[] = [];
      for (let time = 0; time < 3000; time += 1) {
        const { at, walking } = walkAt(visitor.walk, time);
        const stand = standOn(surface, way, at, 0.1);
        expect(Math.hypot(stand.at[0], stand.at[2])).toBeLessThan(JAR.innerRadius - 0.05);
        expect(Math.hypot(...stand.up)).toBeCloseTo(1);
        const last = stands.at(-1);
        if (last) {
          const moved = Math.hypot(...stand.at.map((value, i) => value - last.at[i]!));
          expect(moved).toBeLessThan(visitor.kind === "snail" ? 0.03 : 0.08);
          if (!walking && !last.walking) expect(moved).toBe(0);
        }
        stands.push({ at: stand.at, walking });
      }
    }
  }
  expect([...found]).toContain("snail");
  expect(found.size).toBeGreaterThan(1);
}, 30_000);

it("keeps walkers out of the water, and lets a damselfly sit on a floating leaf", () => {
  const state = planted(5);
  placeItem(state, nextItem(state, "water-lily", { x: 0.35, z: -0.1 }));
  const lily = state.items.at(-1)!;
  lily.age = MATURE_MS;
  const layout = layOutItems(state.soil, state.items);
  const surface = surfaceOf(layout, state.items);
  const heights = [...state.soil.heights].sort((a, b) => a - b);
  const water = heights[Math.floor(heights.length * 0.7)]!;
  let walkers = 0;
  for (let day = 0; day < 10; day++) {
    for (const visitor of visitorsOf(state, day, 0, "summer", water)) {
      if (!("walk" in visitor)) continue;
      walkers++;
      const way = lay(surface, detour(JAR, visitor.walk.loop, feetOf(state.items)));
      expect(Math.min(...way.map(([, y]) => y))).toBeGreaterThan(water);
    }
  }
  expect(walkers).toBeGreaterThan(0);
  for (const level of [water, water + 0.15]) {
    expect(perchOn(lily, layout.ground, 1, level)!.at[1]).toBeGreaterThan(level - 0.01);
  }
}, 30_000);

it("goes around plants' feet and gets out of the hand's way", () => {
  const loop = Array.from({ length: 200 }, (_, i) => [Math.cos(i / 31.83) * 0.7, Math.sin(i / 31.83) * 0.7] as const);
  const foot = { x: 0.68, z: 0.02, radius: 0.12 };
  const bent = detour(JAR, loop, [foot]);
  for (const [x, z] of bent) expect(Math.hypot(x - foot.x, z - foot.z)).toBeGreaterThan(foot.radius * 0.8);
  const gaps = bent.map(([x, z], i) => Math.hypot(x - bent[(i + 1) % 200]![0], z - bent[(i + 1) % 200]![1]));
  expect(Math.max(...gaps)).toBeLessThan(0.08);

  for (const hand of [{ x: 0, z: 0, radius: 0.4 }, { x: 0.9, z: 0, radius: 0.35 }]) {
    const [x, z] = stepAside(JAR, [0.95 * Math.sign(hand.x), 0.01], hand);
    expect(Math.hypot(x - hand.x, z - hand.z)).toBeGreaterThan(hand.radius * 0.95);
    expect(Math.hypot(x, z)).toBeLessThan(JAR.innerRadius);
  }
});

it("lifts a moth along with its plant", () => {
  const state = planted(5);
  const { ground } = layOutItems(state.soil, state.items);
  const fern = state.items.find(({ kind }) => kind === "fern")!;
  const low = perchOn(fern, ground, 1)!;
  const high = perchOn({ ...fern, lift: 0.1 }, ground, 1)!;
  expect(high.at[1] - low.at[1]).toBeCloseTo(0.1, 1);
});

it("gives a moth a leaf inside the jar, on plants that are there", () => {
  const state = planted(5);
  const { ground } = layOutItems(state.soil, state.items);
  const moths = Array.from({ length: 12 }, (_, day) => visitorsOf(state, day, 0))
    .flat()
    .filter((visitor) => "rests" in visitor);
  expect(moths.length).toBeGreaterThan(0);
  for (const { rests, seed } of moths) {
    expect(restAt(rests, 0)).toBeGreaterThanOrEqual(0);
    expect(restAt(rests, 80_000)).toBeLessThan(rests.on.length);
    for (const id of rests.on) {
      const perch = perchOn(state.items.find((item) => item.id === id)!, ground, seed)!;
      expect(Math.hypot(perch.at[0], perch.at[2])).toBeLessThan(JAR.innerRadius - 0.08);
      expect(perch.at[1]).toBeGreaterThan(0.5);
      expect(perch.up[1]).toBeGreaterThan(0);
    }
  }
});

const MISTED = { misted: true };
const DRY = { misted: false };
/** Who comes to a jar with these in it, over so many days. */
function guestsOf(kinds: readonly string[], lately = DRY, water?: number, days = 20, season: SeasonName = "summer"): Visitor[][] {
  const state = newJar("forest", 5, 0);
  kinds.forEach((kind, i) => placeItem(state, nextItem(state, kind, { x: Math.cos(i * 1.7) * 0.55, z: Math.sin(i * 1.7) * 0.55 })));
  grow(state, MATURE_MS);
  return Array.from({ length: days }, (_, day) => visitorsOf(state, day, 0, season, water, lately));
}
const share = (days: Visitor[][], kind: Visitor["kind"]) => days.filter((day) => day.some((one) => one.kind === kind)).length / days.length;

it("lets open flowers bring a butterfly, which goes to them", () => {
  const days = guestsOf(["poppy", "fern", "meadow-daisy"]);
  expect(share(days, "butterfly")).toBeGreaterThan(0.7);
  for (const guest of days.flat()) if (guest.kind === "butterfly" && "rests" in guest) expect(guest.rests.on).not.toContain(2);
  expect(share(guestsOf(["fern", "fern", "grass"]), "butterfly")).toBe(0);
}, 30_000);

it("lets water bring a damselfly, and mist a snail", () => {
  expect(share(guestsOf(["reed", "fern"], DRY, 0.62), "damselfly")).toBeGreaterThan(0.7);
  expect(share(guestsOf(["reed", "fern"]), "damselfly")).toBe(0);
  const green = ["moss", "fern", "fern", "moss"];
  expect(share(guestsOf(green, MISTED), "snail")).toBeGreaterThan(0.9);
  expect(share(guestsOf(green), "snail")).toBeLessThan(0.5);
}, 30_000);

it("lets old wood bring a beetle, and shaded moss glow-worms", () => {
  expect(share(guestsOf(["wood", "fern", "fern", "fern"]), "beetle") + share(guestsOf(["wood", "fern", "fern", "fern"]), "ladybird")).toBeGreaterThan(0.6);
  const state = planted(5);
  const worms = visitorsOf(state, 3, 0, "summer", undefined, DRY).filter(({ kind }) => kind === "glow-worm");
  expect(worms.length).toBeGreaterThan(0);
  expect(worms.length).toBeLessThanOrEqual(3);
  expect(share(guestsOf(["fern", "fern", "fern"]), "glow-worm")).toBe(0);
  expect(visitorsOf(state, 3, 0, "winter", undefined, MISTED).map(({ kind }) => kind)).not.toContain("glow-worm");
}, 30_000);

it("lets only a moth out in winter, and keeps what needs warmth to spring and summer", () => {
  const all = ["wood", "moss", "poppy", "reed", "fern", "moss", "cherry"];
  const seen = (season: SeasonName, lately: typeof DRY | undefined) => {
    const state = newJar("forest", 5, 0);
    all.forEach((kind, i) => placeItem(state, nextItem(state, kind, { x: Math.cos(i * 1.7) * 0.55, z: Math.sin(i * 1.7) * 0.55 })));
    grow(state, MATURE_MS);
    return new Set(Array.from({ length: 12 }, (_, day) => visitorsOf(state, day, 0, season, 0.62, lately).map(({ kind }) => kind)).flat());
  };
  for (const lately of [undefined, MISTED]) {
    expect([...seen("winter", lately)].filter((kind) => kind !== "moth")).toEqual([]);
    for (const kind of ["butterfly", "damselfly", "glow-worm"] as const) expect(seen("autumn", lately)).not.toContain(kind);
  }
  expect(seen("spring", MISTED)).toEqual(seen("summer", MISTED));
  expect(seen("summer", MISTED)).toContain("damselfly");
}, 30_000);

it("never has more than three on the move", () => {
  const kinds = ["wood", "moss", "poppy", "reed", "fern", "birch"];
  for (const day of guestsOf(kinds, MISTED, 0.62)) expect(day.filter(({ kind }) => kind !== "glow-worm").length).toBeLessThanOrEqual(3);
}, 30_000);
