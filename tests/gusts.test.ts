import { describe, expect, it } from "vitest";
import { airGust, leafGust, leafStir, RATE, wave, type Sides } from "../src/app/gusts";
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

describe.each([["air", airGust], ["leaves", leafGust], ["a few leaves", leafStir], ["a wave", wave]] as const)("%s", (_, make) => {
  const all = [1, 2, 3, 4, 5, 6].map((seed) => make(createRandom(seed)));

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
