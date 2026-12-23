import { describe, expect, it } from "vitest";
import { aFew, inMood, MOODS, surprise } from "../src/app/moods";
import { LANDSCAPES } from "../src/landscape";
import { createRandom } from "../src/sim/random";

describe("moods", () => {
  it.each(MOODS.map((mood) => [mood.label, mood] as const))("%s has a few landscapes, and never most of them", (_, mood) => {
    const found = inMood(mood).length;
    expect(found).toBeGreaterThanOrEqual(5);
    expect(found).toBeLessThan(LANDSCAPES.size / 2);
  });

  it("begins with landscapes from different groups", () => {
    for (let seed = 0; seed < 20; seed++) {
      const names = aFew(8, createRandom(seed));
      expect(new Set(names).size).toBe(8);
      expect(new Set(names.map((name) => LANDSCAPES.get(name)!.group)).size).toBe(8);
    }
  });

  it("surprises with another landscape than the present one", () => {
    const random = createRandom(1);
    const names = Array.from({ length: 200 }, () => surprise("forest", random));
    expect(names).not.toContain("forest");
    expect(names.every((name) => LANDSCAPES.has(name))).toBe(true);
    expect(new Set(names).size).toBeGreaterThan(40);
  });
});
