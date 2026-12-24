import { describe, expect, it } from "vitest";
import { nextItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { innerRadiusAt } from "../src/sim/vessel";
import { itemShape } from "../src/sim/shapes";
import { DAY_MS, growthAt, MATURE_MS } from "../src/sim/growth";
import { fitPlant } from "../src/sim/shapes/fit";
import { pullSoil, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { checkPlants } from "./plantChecks";

describe("growth", () => {
  it("runs from planted to mature in two weeks and stops there", () => {
    expect(growthAt(0)).toBe(0);
    expect(growthAt(DAY_MS)).toBeGreaterThan(0.1);
    expect(growthAt(MATURE_MS)).toBe(1);
    expect(growthAt(MATURE_MS * 50)).toBe(1);
  });
});

checkPlants(0, 3);

describe("a plant taller than the jar", () => {
  it("rises out of the neck and only spreads little by little above it", () => {
    const state = createJar(1, 0);
    state.soil = pullSoil(state.soil, 0.7, 0, 0.8);
    const item = nextItem(state, "kelp", { x: 0.9, z: 0, scale: 1.7 });
    const { positions } = fitPlant(itemShape("kelp", item.seed, MATURE_MS), item, { soil: state.soil });
    const foot = soilHeight(state.soil, item.x, item.z);
    const neck = innerRadiusAt(JAR, JAR.rim);
    let highest = 0;
    for (let v = 0; v < positions.length; v += 3) {
      const y = foot + positions[v + 1]!;
      highest = Math.max(highest, y);
      if (y < JAR.rim) continue;
      expect(Math.hypot(item.x + positions[v]!, item.z + positions[v + 2]!)).toBeLessThan(neck + (y - JAR.rim));
    }
    expect(highest).toBeGreaterThan(JAR.rim);
  });
});
