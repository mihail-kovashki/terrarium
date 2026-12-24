import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MATURE_MS } from "../src/sim/growth";
import { footing, groundHeight, layOut, placeOnTop, restingPose, rooted, sameGround, settledPose, topples, type Ground, type Thing } from "../src/sim/ground";
import { placementOf, nextItem, type Item, type ItemKind } from "../src/sim/items";
import { itemShape } from "../src/sim/shapes";
import type { Shape } from "../src/sim/shapes/shape";
import { fitPlant } from "../src/sim/shapes/fit";
import { createSoil, pullSoil, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const state = createJar(3, 0);
const soil = pullSoil(state.soil, 0.5, 0.2, 0.3);
const put = (kind: ItemKind, x: number, z: number, scale = 1): Item =>
  nextItem(state, kind, { x, z, turn: 0.8, scale });
const laid = (...args: Parameters<typeof layOut>) => layOut(...args).ground;
const thing = (item: Item) => ({ item, shape: itemShape(item.kind, item.seed, 0) });

describe("ground", () => {
  it("is the soil where nothing lies on it", () => {
    const ground = laid(soil, [thing(put("rock", 0.5, 0.2))]);
    expect(groundHeight(ground, -0.7, -0.3)).toBe(soilHeight(soil, -0.7, -0.3));
    expect(groundHeight({ soil }, 0.5, 0.2)).toBe(soilHeight(soil, 0.5, 0.2));
  });

  it.each(["rock", "wood"] as const)("covers the top of a %s as it is drawn", (kind) => {
    const item = put(kind, 0.4, 0.1, 1.3);
    const { shape } = thing(item);
    const ground = laid(soil, [{ item, shape }]);
    const { y, up } = restingPose(soil, item);
    const upright = new THREE.Vector3(0, 1, 0);
    const turned = new THREE.Quaternion()
      .setFromAxisAngle(upright, item.turn)
      .multiply(new THREE.Quaternion().setFromUnitVectors(upright, new THREE.Vector3(...up)));
    const point = new THREE.Vector3();
    let under = Infinity;
    let highest = -Infinity;
    for (let i = 0; i < shape.positions.length; i += 3) {
      point.fromArray(shape.positions, i).multiplyScalar(item.scale).applyQuaternion(turned);
      const above = groundHeight(ground, item.x + point.x, item.z + point.z) - (y + point.y);
      under = Math.min(under, above);
      highest = Math.max(highest, y + point.y);
    }
    expect(under).toBeGreaterThan(-0.03);
    expect(highest).toBeGreaterThan(soilHeight(soil, item.x, item.z) + 0.1);
  });

  it("only counts as changed near what changed", () => {
    const rock = put("rock", 0.6, 0);
    const a = laid(soil, [thing(rock)]);
    const b = laid(soil, [thing({ ...rock, z: 0.05 })]);
    expect(sameGround(a, b, 0.6, 0, 0.2)).toBe(false);
    expect(sameGround(a, b, -0.7, 0, 0.3)).toBe(true);
    expect(sameGround(a, { soil }, -0.7, 0, 0.3)).toBe(true);
  });
});

describe("a model whose looks were improved", () => {
  it("lies, and lets things lie on it, as in jars saved before", () => {
    const level = createSoil(3);
    const [old, stone] = [thing(put("rock", 0, 0, 1.2)), thing(put("rock", 0.12, 0.05, 0.5))];
    // Taller, and shifted to one side.
    const better = { ...old.shape, positions: old.shape.positions.map((at, i) => (i % 3 === 0 ? at + 0.1 : at * 1.2)) };
    const before = layOut(level, [old, stone]);
    expect(layOut(level, [{ item: old.item, shape: { ...better, lying: old.shape } }, stone]).poses).toEqual(before.poses);
    expect(layOut(level, [{ item: old.item, shape: better }, stone]).poses).not.toEqual(before.poses);
  });
});

describe("little characters", () => {
  const mouse = (x: number, z: number): Thing => ({ ...thing(put("ornament", x, z, 0.5)), item: { ...put("ornament", x, z, 0.5), model: "ornament-mouse-scarf" } });

  it("keep their feet above the grass", () => {
    const soil = createSoil(3);
    expect(settledPose({ soil }, mouse(0.2, 0)).y).toBeGreaterThan(soilHeight(soil, 0.2, 0) - 0.005);
  });

  it("stand upright on a slope and on the side of a stone", () => {
    const hill = pullSoil(createSoil(3), 0, 0, 0.5);
    expect(settledPose({ soil: hill }, mouse(0.3, 0)).up).toEqual([0, 1, 0]);
    const { tops } = layOut(createSoil(3), [thing(put("rock", 0, 0, 1.4))]);
    for (const x of [0, 0.15, 0.3]) expect(settledPose(tops, mouse(x, 0)).up).toEqual([0, 1, 0]);
  });
});

describe("things resting on each other", () => {
  const level = createSoil(3);
  const at = (kind: ItemKind, x: number, z: number, id: number, turn = 0) => ({
    ...thing({ ...put(kind, x, z, 1.2), turn }),
    id,
  });
  const lay = (...things: ReturnType<typeof at>[]) =>
    layOut(level, things.map(({ item, shape, id }) => ({ item: { ...item, id }, shape })));

  it("leaves something that touches nothing exactly as it lay on the soil", () => {
    const wood = at("wood", 0, 0.6, 2);
    const { poses } = lay(at("rock", 0, -0.6, 1), wood);
    expect(poses.get(2)).toEqual(restingPose(level, wood.item));
  });

  it("props wood up on a rock, with its other end down", () => {
    const { poses } = lay(at("rock", 0.4, 0, 1), at("wood", 0, 0, 2));
    const { y, up } = poses.get(2)!;
    expect(up[0]).toBeLessThan(-0.15);
    expect(y).toBeGreaterThan(poses.get(1)!.y + 0.05);
  });

  it("stacks a rock on a rock", () => {
    const { poses } = lay(at("rock", 0, 0, 1), at("rock", 0.02, 0, 2));
    expect(poses.get(2)!.y).toBeGreaterThan(poses.get(1)!.y + 0.2);
  });

  it("always comes to rest the same way, and never inside what is below", () => {
    for (let i = 0; i < 12; i++) {
      const below = at("rock", 0, 0, 1);
      const above = at(i % 2 ? "wood" : "rock", Math.cos(i) * 0.4, Math.sin(i) * 0.4, 2, i);
      const { tops } = lay(below);
      const pose = settledPose(tops, above);
      expect(settledPose(tops, above)).toEqual(pose);
      expect(lay(below, above).poses.get(2)).toEqual(pose);
      expect(pose.up.every(Number.isFinite) && Number.isFinite(pose.y)).toBe(true);
    }
  });
});

describe.each(["moss", "fern", "vine"] as const)("%s among rocks and wood", (kind) => {
  const things = [put("rock", 0.1, 0, 1.4), put("wood", -0.3, 0.3)].map(thing);
  const ground = laid(soil, things);

  it("lies over them and never moves its own place", () => {
    for (const [x, z] of [[0.1, 0], [0.45, 0.1], [-0.3, 0.1]] as const) {
      const item = put(kind, x, z);
      const before = structuredClone(item);
      const { positions } = itemShape(kind, item.seed, MATURE_MS);
      const fitted = fitPlant(itemShape(kind, item.seed, MATURE_MS), item, ground);
      const foot = groundHeight(ground, x, z);
      let deepest = 0;
      for (let i = 0; i < positions.length; i += 3) {
        if (positions[i + 1]! < 0) continue; // Roots and skirts belong below.
        const [px, py, pz] = [x + fitted.positions[i]!, foot + fitted.positions[i + 1]!, z + fitted.positions[i + 2]!];
        if (Math.hypot(px, pz) < 0.9) deepest = Math.min(deepest, py - groundHeight(ground, px, pz));
      }
      expect(deepest).toBeGreaterThan(-0.001);
      expect(item).toEqual(before);
      expect(fitPlant(itemShape(kind, item.seed, MATURE_MS), item, ground)).toEqual(fitted);
    }
  });
});

it("lays moss on a tall stone without stretching it", () => {
  const ground = laid(soil, [thing(put("rock", 0, 0, 1.7))]);
  const level = laid(soil, []);
  /** The longest side of any blade or bit of cushion. */
  const longest = (at: number, on: typeof ground) => {
    const item = put("moss", at, 0);
    const shape = itemShape("moss", item.seed, MATURE_MS);
    const { positions } = fitPlant(shape, item, on);
    const side = (a: number, b: number) => Math.hypot(...[0, 1, 2].map((axis) => positions[a * 3 + axis]! - positions[b * 3 + axis]!));
    return shape.indices.reduce((most, a, i) => Math.max(most, side(a, shape.indices[i % 3 === 2 ? i - 2 : i + 1]!)), 0);
  };
  const usual = longest(0.5, level);
  for (const at of [0, 0.2, 0.35, 0.5]) expect(longest(at, ground)).toBeLessThan(usual * 3);
});

describe("plants that stand on their own foot", () => {
  const rock = thing(put("rock", 0, 0, 1.6));
  const ground = laid(soil, [rock]);

  it("stand on the soil right beside a rock, where moss would climb", () => {
    // The first spot clear of the rock itself, going right from its middle.
    let x = 0;
    while (groundHeight({ soil, lift: ground.bare }, x, 0) - soilHeight(soil, x, 0) > 0.001) x += 0.01;
    expect(groundHeight(ground, x, 0)).toBeGreaterThan(soilHeight(soil, x, 0) + 0.05);
    const beside = { ...put("grass", 0, 0), x };
    expect(groundHeight(footing(ground, beside), x, 0)).toBe(soilHeight(soil, x, 0));
  });

  it("stand level on top of one", () => {
    const top = footing(ground, put("grass", 0, 0));
    expect(groundHeight(top, 0, 0)).toBeGreaterThan(soilHeight(soil, 0, 0) + 0.3);
    expect(groundHeight(top, 0.3, 0.2)).toBe(groundHeight(top, 0, 0));
  });
});

describe("ferns, which lean up what they stand beside", () => {
  const rock = thing(put("rock", 0, 0, 1.6));
  const ground = laid(soil, [rock]);
  const above = (on: Ground, x: number) => groundHeight(on, x, 0) - soilHeight(soil, x, 0);
  const at = (x: number) => rooted(ground, { ...put("fern", 0, 0), x }, 0.1);
  let edge = 0;
  while (above({ soil, lift: ground.bare }, edge) > 0.001) edge += 0.01;

  it("have their foot on the soil beside a rock, and still climb towards it", () => {
    expect(above(ground, edge)).toBeGreaterThan(0.05);
    expect(above(at(edge), edge)).toBeCloseTo(0, 5);
    expect(above(at(edge), edge - 0.1)).toBeGreaterThan(0.1);
  });

  it("never stand halfway up its side", () => {
    for (let x = 0; x < edge + 0.2; x += 0.005) {
      const foot = above(at(x), x);
      const near = [-0.03, -0.015, 0, 0.015, 0.03].map((by) => above({ soil, lift: ground.bare }, x + by));
      expect(foot).toBeGreaterThanOrEqual(Math.min(...near) - 0.02);
      expect(foot).toBeLessThanOrEqual(Math.max(...near) + 0.02);
    }
  });

  it("feel the same ground as before where nothing is steep", () => {
    expect(rooted(ground, put("fern", 0, 0), 0.1)).toBe(ground);
    expect(rooted(ground, { ...put("fern", 0, 0), x: 0.9 }, 0.1)).toBe(ground);
  });
});

describe("plants under an arch", () => {
  /** Two feet and a beam across them, with its underside this high. */
  const gate = (high: number, model = "ornament-gate-red"): Thing => {
    const boxes = [
      [-0.45, 0, 0.1, high + 0.1],
      [0.35, 0, 0.1, high + 0.1],
      [-0.45, high, 0.9, 0.1],
    ] as const;
    const positions = boxes.flatMap(([x, y, wide, tall]) =>
      [x, x + wide].flatMap((a) => [y, y + tall].flatMap((b) => [-0.2, 0.2].flatMap((c) => [a, b, c]))),
    );
    // Only tops and undersides count for what stands on it.
    const indices = boxes.flatMap((_, box) => [0, 1, 4, 1, 5, 4, 2, 3, 6, 3, 7, 6].map((at) => at + box * 8));
    return { item: { ...put("ornament", 0, 0), model, turn: 0 }, shape: { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) } as Shape };
  };
  const level = createSoil(3);
  const raisedAt = (things: Thing[], x: number) =>
    groundHeight(footing(laid(level, things), put("grass", x, 0)), x, 0) - soilHeight(level, x, 0);

  it("stand on the soil when it is high enough", () => {
    expect(raisedAt([gate(0.5)], 0)).toBe(0);
    expect(raisedAt([gate(0.12)], 0)).toBeGreaterThan(0.15);
  });

  it("stand on its foot, and on a stone that lies below it", () => {
    expect(raisedAt([gate(0.5)], 0.4)).toBeGreaterThan(0.4);
    const stone = thing(put("rock", 0, 0, 0.5));
    expect(raisedAt([stone, gate(0.5)], 0)).toBeGreaterThan(0.05);
  });

  it("stay on top of anything else with a gap below it, as in jars planted before", () => {
    expect(raisedAt([gate(0.5, "rock-river-flat")], 0)).toBeGreaterThan(0.5);
  });

  it("notice a stone put below it", () => {
    const stone = thing(put("rock", 0, 0, 0.5));
    expect(sameGround(laid(level, [gate(0.5)]), laid(level, [stone, gate(0.5)]), 0, 0, 0.1)).toBe(false);
  });
});

describe("things put down on the shoulder of a rock", () => {
  const level = createSoil(3);
  const big = thing({ ...put("rock", 0, 0, 1.6), turn: 0 });
  const { tops } = layOut(level, [big]);
  const small = (x: number, z: number) => thing({ ...put("rock", x, z, 0.8), id: 9 });

  it("slide off until they stand firm", () => {
    let slid = 0;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const { item, shape } = small(Math.cos(angle) * 0.45, Math.sin(angle) * 0.42);
      if (!topples(tops, { item, shape })) continue;
      slid += 1;
      const place = placeOnTop(tops, { item, shape }, item)!;
      expect(topples(tops, { item: { ...item, ...place }, shape })).toBeUndefined();
      // Outwards, and no further than it has to.
      expect(Math.hypot(place.x, place.z)).toBeGreaterThan(0.45);
      expect(Math.hypot(place.x, place.z)).toBeLessThan(0.95);
    }
    expect(slid).toBeGreaterThan(3);
  });

  it("stay where they are asked to go on top or on the soil", () => {
    for (const [x, z] of [[0, 0], [0.85, 0]] as const) {
      const { item, shape } = small(x, z);
      expect(placeOnTop(tops, { item, shape }, item)).toEqual(placementOf(item));
    }
  });
});
