import { describe, expect, it } from "vitest";
import { nextItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { innerRadiusAt } from "../src/sim/vessel";
import { itemShape } from "../src/sim/shapes";
import { DAY_MS, MATURE_MS } from "../src/sim/growth";
import { fitPlant } from "../src/sim/shapes/fit";
import type { Shape } from "../src/sim/shapes/shape";
import { pullSoil, soilHeight } from "../src/sim/soil";
import { SPECIES } from "../src/sim/species";
import { createJar } from "../src/sim/state";

const AGES = [0, DAY_MS, 3 * DAY_MS, 7 * DAY_MS, MATURE_MS];

/** The size of the box around a plant. */
function extent({ positions }: Shape) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3]!, value);
    high[i % 3] = Math.max(high[i % 3]!, value);
  });
  return Math.hypot(...high.map((value, i) => value - low[i]!));
}

/** Whether two shapes are alike to the last number. `toEqual` does the same, but takes half a minute for all plants. */
function same(a: Shape, b: Shape): boolean {
  const keys = Object.keys(a) as (keyof Shape)[];
  return keys.length === Object.keys(b).length && keys.every((key) => {
    const [one, other] = [a[key], b[key]];
    if (!ArrayBuffer.isView(one) || !ArrayBuffer.isView(other)) return Object.is(one, other);
    return one.length === other.length && one.every((value, i) => Object.is(value, other[i]));
  });
}

const thumbs = Object.keys(import.meta.glob("../public/thumbs/*.webp", { query: "?url" }));

/** Checks every so many plants, beginning with one of the first. Each file takes its share, so that they are tested side by side. */
export function checkPlants(first: number, every: number): void {
  describe.each([...SPECIES.keys()].filter((_, i) => i % every === first))("%s", (kind) => {
    it("has a small picture for the catalogue", () => {
      expect(thumbs, "npm run pictures -- --plant-thumbs makes it").toContain(`../public/thumbs/${kind}.webp`);
    });

    it("is the same plant for the same seed and age", () => {
      for (const age of AGES) {
        expect(same(itemShape(kind, 42, age), itemShape(kind, 42, age)), `${age / DAY_MS} days old`).toBe(true);
      }
    });

    it("differs between seeds", () => {
      expect(same(itemShape(kind, 1, MATURE_MS), itemShape(kind, 2, MATURE_MS))).toBe(false);
    });

    it("gets bigger with age, and already looks different after a day", () => {
      for (const seed of [1, 2, 3, 4, 5]) {
        const sizes = AGES.map((age) => extent(itemShape(kind, seed, age)));
        for (let i = 1; i < sizes.length; i++) {
          expect(sizes[i]).toBeGreaterThan(sizes[i - 1]!);
        }
        expect(sizes[1]! / sizes[0]!).toBeGreaterThan(1.1);
      }
    });

    it("is a sound shape at every age", () => {
      for (let seed = 0; seed < 8; seed++) {
        for (const age of AGES) {
          const { positions, normals, colors, indices } = itemShape(kind, seed, age);
          const vertices = positions.length / 3;
          expect(vertices).toBeGreaterThan(0);
          expect(normals.length).toBe(positions.length);
          expect(colors.length).toBe(positions.length);
          expect(positions.every(Number.isFinite) && normals.every(Number.isFinite)).toBe(true);
          expect(indices.every((index) => index < vertices)).toBe(true);
          expect(indices.length / 3).toBeLessThan(8000);
        }
      }
    });

    it("stays inside the glass and out of the soil wherever it stands", () => {
      const state = createJar(1, 0);
      state.soil = pullSoil(pullSoil(state.soil, 0.7, 0.3, 0.5), -0.6, 0, -0.2);
      for (let i = 0; i < 24; i++) {
        state.nextId = i + 1;
        const angle = i * 2.4;
        const item = nextItem(state, kind, {
          x: Math.cos(angle) * (i % 3),
          z: Math.sin(angle) * (i % 3),
          scale: 1.7,
        });
        const shape = itemShape(kind, item.seed, MATURE_MS);
        const { positions } = fitPlant(shape, item, { soil: state.soil });
        const foot = soilHeight(state.soil, item.x, item.z);
        let deepest = 0;
        let closest = Infinity;
        for (let v = 0; v < positions.length; v += 3) {
          const x = item.x + positions[v]!;
          const y = foot + positions[v + 1]!;
          const z = item.z + positions[v + 2]!;
          if (y < JAR.rim) closest = Math.min(closest, innerRadiusAt(JAR, y) - Math.hypot(x, z));
          deepest = Math.min(deepest, y - soilHeight(state.soil, x, z));
        }
        expect(closest).toBeGreaterThan(0);
        expect(deepest).toBeGreaterThan(-0.35);
      }
    });
  });
}
