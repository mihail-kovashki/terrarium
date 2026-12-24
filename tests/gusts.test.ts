import { describe, expect, it } from "vitest";
import { airGust, BREEZE, breeze, RATE, type Sides } from "../src/app/gusts";
import { createRandom } from "../src/sim/random";

/** How loud it is in each tenth of a second, on both sides together. */
function loudness([left, right]: Sides): number[] {
  const part = RATE / 10;
  return Array.from({ length: Math.floor(left.length / part) }, (_, k) => {
    let sum = 0;
    for (let i = k * part; i < (k + 1) * part; i++) sum += left[i]! ** 2 + right[i]! ** 2;
    return Math.sqrt(sum / part / 2);
  });
}

describe("a gust", () => {
  const all = [1, 2, 3, 4, 5, 6].map((seed) => airGust(createRandom(seed)));

  it("begins and ends in silence, and is never broken or too loud", () => {
    for (const sides of all) {
      for (const side of sides) {
        expect(side.every(Number.isFinite)).toBe(true);
        expect(Math.abs(side[0]!)).toBeLessThan(0.02);
        expect(Math.abs(side.at(-1)!)).toBeLessThan(0.02);
      }
      const loud = loudness(sides);
      expect(Math.max(...loud)).toBeCloseTo(0.25, 3);
      expect(loud.at(-1)!).toBeLessThan(0.05);
    }
  });

  it("is never the same twice, and differs from side to side", () => {
    expect(new Set(all.map(([left]) => left.length)).size).toBeGreaterThan(4);
    for (const [left, right] of all) expect(left).not.toEqual(right);
  });
});

it("has a breeze that is soft, never stops within a stretch and fits to the next", () => {
  for (const seed of [1, 2, 3]) {
    const loud = loudness(breeze(createRandom(seed)));
    const within = loud.slice(BREEZE.fade * 10, (BREEZE.seconds - BREEZE.fade) * 10);
    expect(Math.min(...within)).toBeGreaterThan(0.01);
    expect(loud[0]!).toBeLessThan(0.02);
    expect(loud.at(-1)!).toBeLessThan(0.02);
  }
});
