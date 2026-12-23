import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { MATURE_MS } from "../src/sim/growth";
import { createGround, groundHeight, restingPose, sameGround } from "../src/sim/ground";
import { nextItem, type Item, type ItemKind } from "../src/sim/items";
import { itemShape } from "../src/sim/shapes";
import { fitPlant } from "../src/sim/shapes/fit";
import { pullSoil, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const state = createJar(3, 0);
const soil = pullSoil(state.soil, 0.5, 0.2, 0.3);
const put = (kind: ItemKind, x: number, z: number, scale = 1): Item =>
  nextItem(state, kind, { x, z, turn: 0.8, scale });
const thing = (item: Item) => ({ item, shape: itemShape(item.kind, item.seed, 0) });

describe("ground", () => {
  it("is the soil where nothing lies on it", () => {
    const ground = createGround(soil, [thing(put("rock", 0.5, 0.2))]);
    expect(groundHeight(ground, -0.7, -0.3)).toBe(soilHeight(soil, -0.7, -0.3));
    expect(groundHeight({ soil }, 0.5, 0.2)).toBe(soilHeight(soil, 0.5, 0.2));
  });

  it.each(["rock", "wood"] as const)("covers the top of a %s as it is drawn", (kind) => {
    const item = put(kind, 0.4, 0.1, 1.3);
    const { shape } = thing(item);
    const ground = createGround(soil, [{ item, shape }]);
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
    const a = createGround(soil, [thing(rock)]);
    const b = createGround(soil, [thing({ ...rock, z: 0.05 })]);
    expect(sameGround(a, b, 0.6, 0, 0.2)).toBe(false);
    expect(sameGround(a, b, -0.7, 0, 0.3)).toBe(true);
    expect(sameGround(a, { soil }, -0.7, 0, 0.3)).toBe(true);
  });
});

describe.each(["moss", "fern", "vine"] as const)("%s among rocks and wood", (kind) => {
  const things = [put("rock", 0.1, 0, 1.4), put("wood", -0.3, 0.3)].map(thing);
  const ground = createGround(soil, things);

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
