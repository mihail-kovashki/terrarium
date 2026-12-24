import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { LANDSCAPES, landscapeOf, newJar, vesselOf, waterOf } from "../src/landscape";
import { createNightGlow, type Ground, type Thing } from "../src/render/nightGlow";
import { soilHeight } from "../src/sim/soil";
import { standingWater } from "../src/sim/water";

const jarOf = (name: string, things: Thing[] = []): Ground => {
  const { soil, seed } = newJar(name, 7, 0, vesselOf(name));
  return { soil, seed, things, water: standingWater(soil, null, waterOf(landscapeOf(name))) };
};
const block = (kind: string, x: number, z: number, size = 0.5): Thing => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size, 6, 6, 6));
  mesh.position.set(x, 0.6, z);
  mesh.updateMatrixWorld();
  return { kind, mesh };
};
/** Where it shines at this time, and how brightly. */
const shining = (name: string, ground: Ground, time = 0) => {
  const glow = createNightGlow(landscapeOf(name).night!.glow!);
  glow.settle(ground);
  glow.glow(1, time);
  const { position, glow: bright } = glow.points.geometry.attributes as { position: THREE.BufferAttribute; glow: THREE.BufferAttribute };
  const spots = Array.from({ length: bright.count }, (_, i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i), bright: bright.getX(i) })).filter((one) => one.bright > 0);
  return { glow, spots };
};

describe("small lights of the night", () => {
  it("find a place in a bare jar where they need only the ground, and are out by day", () => {
    for (const name of ["terraced-rice", "salt-mirror", "pitcher-bog", "fern-gully"]) {
      const ground = jarOf(name);
      const { glow, spots } = shining(name, ground);
      expect(spots.length, name).toBeGreaterThan(1);
      for (const { x, y, z } of spots) expect(y, name).toBeGreaterThan(soilHeight(ground.soil, x, z) - 0.01);
      glow.glow(0, 0);
      expect(glow.points.visible, name).toBe(false);
    }
  });

  it("puts one moon on each step of the rice fields", () => {
    const heights = shining("terraced-rice", jarOf("terraced-rice")).spots.map(({ y }) => y).sort((a, b) => a - b);
    expect(heights.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < heights.length; i++) expect(heights[i]! - heights[i - 1]!).toBeGreaterThan(0.08);
  });

  it("glows on wood, and nowhere without any", () => {
    expect(shining("old-stump", jarOf("old-stump")).glow.points.visible).toBe(false);
    expect(shining("old-stump", jarOf("old-stump", [block("wood", 0, 0)])).spots.length).toBeGreaterThan(10);
    expect(shining("mangrove-edge", jarOf("mangrove-edge", [block("mangrove", 0, 0), block("mangrove", 0.6, 0)])).spots.length).toBeGreaterThan(40);
  });

  it("shows one pair of eyes at a time, which sometimes blinks", () => {
    const things = [block("wood", 0, -0.3, 0.7), block("fern", -0.5, -0.2), block("fern", 0.5, -0.2)];
    const seen = [0, 2, 3.4].map((time) => shining("root-arch", jarOf("root-arch", things), time).spots.length);
    expect(seen).toEqual([2, 2, 0]);
  });

  it("is the same every time for the same jar", () => {
    const at = () => shining("pitcher-bog", jarOf("pitcher-bog"), 5).spots;
    expect(at()).toEqual(at());
  });

  it("belongs to landscapes whose night comes", () => {
    for (const [name, { night, retired }] of LANDSCAPES) if (night?.glow) expect(retired, name).toBeUndefined();
  });
});
