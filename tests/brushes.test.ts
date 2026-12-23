import { describe, expect, it } from "vitest";
import { dabSoil, rampSoil, TERRACE, type HeldBrush } from "../src/sim/brushes";
import { createSoil, pullSoil, SOIL, soilHeight, type Soil } from "../src/sim/soil";

const hold = (soil: Soil, brush: HeldBrush, seconds: number, dab = {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    soil = dabSoil(soil, brush, { x: 0, z: 0, reach: 0.5, strength: 0.6, seconds: 1 / 60, level: 0.7, ...dab });
  }
  return soil;
};
const roughness = (soil: Soil) => {
  let sum = 0;
  for (let x = -0.3; x < 0.3; x += 0.05) {
    sum += Math.abs(soilHeight(soil, x - 0.05, 0) + soilHeight(soil, x + 0.05, 0) - 2 * soilHeight(soil, x, 0));
  }
  return sum;
};

describe("brushes", () => {
  const start = createSoil(1);

  it("raises and lowers the middle, and leaves what is out of reach alone", () => {
    expect(soilHeight(hold(start, "raise", 0.5), 0, 0)).toBeGreaterThan(soilHeight(start, 0, 0) + 0.1);
    expect(soilHeight(hold(start, "lower", 0.5), 0, 0)).toBeLessThan(soilHeight(start, 0, 0) - 0.08);
    expect(soilHeight(hold(start, "raise", 0.5), 0.8, 0)).toBe(soilHeight(start, 0.8, 0));
  });

  it("stays within the limits of the jar, however long it is held", () => {
    for (const brush of ["raise", "lower", "terrace"] as const) {
      const soil = hold(start, brush, 6, { strength: 1 });
      expect(Math.min(...soil.heights)).toBeGreaterThanOrEqual(SOIL.lowest);
      expect(Math.max(...soil.heights)).toBeLessThanOrEqual(SOIL.highest);
    }
  });

  it("smooths bumps", () => {
    const bumpy = [-0.25, 0, 0.25].reduce<Soil>((soil, x) => pullSoil(soil, x, 0, 0.12, 0.12), start);
    expect(roughness(hold(bumpy, "smooth", 1))).toBeLessThan(roughness(bumpy) / 2);
  });

  it("levels the ground to the height it is given", () => {
    const level = hold(start, "level", 2);
    for (const x of [-0.2, 0, 0.2]) expect(soilHeight(level, x, 0)).toBeCloseTo(0.7, 2);
  });

  it("lays an even slope between two heights", () => {
    const hill = pullSoil(start, 0.6, 0, 0.35);
    const [low, high] = [soilHeight(hill, -0.6, 0), soilHeight(hill, 0.6, 0)];
    const slope = rampSoil(hill, { x: -0.6, z: 0 }, { x: 0.6, z: 0 }, 0.3);
    expect(soilHeight(slope, 0, 0)).toBeCloseTo((low + high) / 2, 2);
    expect(soilHeight(slope, -0.3, 0)).toBeCloseTo(low + (high - low) / 4, 2);
  });

  it("cuts a slope into flat steps", () => {
    const slope = rampSoil(pullSoil(start, 0.9, 0, 0.4), { x: -0.9, z: 0 }, { x: 0.9, z: 0 }, 0.5);
    const steps = hold(slope, "terrace", 2, { reach: 0.9 });
    const heights = Array.from({ length: 40 }, (_, i) => soilHeight(steps, -0.4 + i * 0.02, 0));
    const onStep = heights.filter((height) => {
      const off = height / TERRACE - Math.round(height / TERRACE);
      return Math.abs(off) < 0.12;
    });
    expect(onStep.length).toBeGreaterThan(heights.length * 0.6);
  });
});
