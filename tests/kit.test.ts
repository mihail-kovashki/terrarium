import { describe, expect, it } from "vitest";
import { bend, blade, lathe, tube } from "../src/sim/shapes/kit";
import { ShapeBuilder, type Shape, type Vec3 } from "../src/sim/shapes/shape";

const GREEN: Vec3 = [0.1, 0.5, 0.1];

/** The share of triangles that face the way their corners say. Any other would be shaded inside out. */
function facing({ positions, normals, indices }: Shape): number {
  let good = 0;
  let all = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[i + k]! * 3) as [number, number, number];
    const p = (at: number, k: number) => positions[at + k]!;
    const u = [0, 1, 2].map((k) => p(b, k) - p(a, k)) as [number, number, number];
    const v = [0, 1, 2].map((k) => p(c, k) - p(a, k)) as [number, number, number];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...n) < 1e-12) continue;
    all++;
    const said = [0, 1, 2].map((k) => normals[a + k]! + normals[b + k]! + normals[c + k]!);
    if (n[0]! * said[0]! + n[1]! * said[1]! + n[2]! * said[2]! > 0) good++;
  }
  expect(all).toBeGreaterThan(0);
  return good / all;
}

const PATHS: Vec3[][] = [
  bend([0, 0, 0], 8, 0.5, () => 1, () => Math.PI / 2),
  bend([0, 0, 0], 8, 0.5, (t) => t * 3, (t) => 1.4 - 2 * t),
  bend([0.1, 0, 0], 5, 0.3, () => -2, () => 0),
];

describe("the plant kit", () => {
  it.each(PATHS.map((path, i) => [i, path] as const))("makes stems that face outwards along path %i", (_, path) => {
    const shape = new ShapeBuilder();
    tube(shape, path, { radius: (t) => 0.02 * (1 - t * 0.5), color: () => GREEN });
    expect(facing(shape.build())).toBe(1);
  });

  it.each(PATHS.map((path, i) => [i, path] as const))("makes leaves with one clear upper side along path %i", (_, path) => {
    const shape = new ShapeBuilder();
    blade(shape, path, { width: (t) => 0.03 * Math.sin(Math.PI * (0.1 + 0.9 * t)), color: () => GREEN, fold: 0.3 });
    expect(facing(shape.build())).toBe(1);
  });

  it("makes turned bodies that face outwards, whichever way they point", () => {
    for (const up of [[0, 1, 0], [1, 0.2, 0], [0, 0, 1], [0, -1, 0]] as Vec3[]) {
      const shape = new ShapeBuilder();
      lathe(shape, [0, 0, 0], [[0, 0], [0.1, 0.05], [0.12, 0.1], [0.06, 0.18], [0, 0.2]], { color: () => GREEN, up });
      expect(facing(shape.build())).toBe(1);
    }
  });

  it("notes what glows, and only when something does", () => {
    const dark = new ShapeBuilder();
    tube(dark, PATHS[0]!, { radius: () => 0.01, color: () => GREEN });
    expect(dark.build().glow).toBeUndefined();
    const lit = new ShapeBuilder();
    tube(lit, PATHS[0]!, { radius: () => 0.01, color: () => GREEN, glow: 1 });
    expect(lit.build().glow?.every((value) => value === 1)).toBe(true);
  });
});
