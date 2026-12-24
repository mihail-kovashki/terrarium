import { describe, expect, it } from "vitest";
import { inMood, MOODS, OFFERED, START_HERE, surprise } from "../src/app/moods";
import { FIRST_LANDSCAPE, LANDSCAPES, vesselOf } from "../src/landscape";
import { createRandom } from "../src/sim/random";

describe("moods", () => {
  it.each(MOODS.map((mood) => [mood.label, mood] as const))("%s has a few landscapes, and never most of them", (_, mood) => {
    const found = inMood(mood).length;
    expect(found).toBeGreaterThanOrEqual(5);
    expect(found).toBeLessThan(OFFERED.size / 2);
  });

  it("leaves no landscape out", () => {
    const found = new Set(MOODS.flatMap(inMood));
    expect([...OFFERED.keys()].filter((name) => !found.has(name))).toEqual([]);
  });

  it("offers no landscape that was retired, and still has it for the jars that do", () => {
    expect(LANDSCAPES.get("tree-fern-valley")?.retired).toBe(true);
    expect(OFFERED.has("tree-fern-valley")).toBe(false);
    expect(MOODS.flatMap(inMood)).not.toContain("tree-fern-valley");
  });

  it("puts a garden of succulents where it is warm and dry", () => {
    expect(inMood(MOODS.find(({ label }) => label === "Warm and dry")!)).toContain("succulent-mosaic");
  });

  it("begins with twelve different landscapes in different vessels", () => {
    expect(new Set(START_HERE).size).toBe(12);
    expect(START_HERE.every((name) => OFFERED.has(name))).toBe(true);
    expect(new Set(START_HERE.map((name) => vesselOf(name).name)).size).toBeGreaterThanOrEqual(5);
    expect(START_HERE[0]).toBe(FIRST_LANDSCAPE);
  });

  it("surprises with another landscape than the present one", () => {
    const random = createRandom(1);
    const names = Array.from({ length: 200 }, () => surprise("forest", "In flower", random));
    expect(names).not.toContain("forest");
    expect(names.every((name) => OFFERED.has(name))).toBe(true);
    expect(new Set(names).size).toBeGreaterThan(40);
    expect(names.filter((name) => LANDSCAPES.get(name)!.group === "Storybook")).toEqual([]);
  });

  it("surprises with a storybook scene only where those are shown", () => {
    const random = createRandom(2);
    const names = Array.from({ length: 50 }, () => surprise("last-slice", "Storybook", random));
    expect(names).not.toContain("last-slice");
    expect(names.every((name) => LANDSCAPES.get(name)!.group === "Storybook")).toBe(true);
  });
});
