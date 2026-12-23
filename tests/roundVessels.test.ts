import { describe, expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { itemShape } from "../src/sim/shapes";
import { MATURE_MS } from "../src/sim/growth";
import { fitPlant } from "../src/sim/shapes/fit";
import { nextItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { ROUND_VESSELS } from "../src/sim/roundVessels";
import { deserialize, serialize } from "../src/sim/save";
import { soilHeight } from "../src/sim/soil";
import { fromCore, innerRadiusAt } from "../src/sim/vessel";

describe.each(ROUND_VESSELS.map((vessel) => [vessel.name, vessel] as const))("the %s", (_, vessel) => {
  it("stands on the same round ground as the jar", () => {
    expect([vessel.innerRadius, vessel.grid, vessel.half]).toEqual([JAR.innerRadius, JAR.grid, JAR.half]);
    // There is room for what stands on the ground from just above the rounded foot up to the shoulder.
    for (let y = 0.36; y < vessel.shoulder; y += 0.02) expect(innerRadiusAt(vessel, y)).toBeGreaterThan(JAR.innerRadius - 0.002);
    expect(vessel.shoulder).toBeGreaterThan(1);
  });

  it("has walls that only go up", () => {
    for (const line of [vessel.outer, vessel.inner]) {
      for (let i = 1; i < line.length; i++) expect(line[i]![1]).toBeGreaterThanOrEqual(line[i - 1]![1]);
    }
  });

  it("is saved with the jar", () => {
    const state = newJar("forest", 3, 0, vessel);
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
  });

  it("keeps a fern at its edge inside the glass, as far up as there is glass", () => {
    const state = newJar("forest", 3, 0, vessel);
    const fern = nextItem(state, "fern", { x: 1, z: 0.2, scale: 1.4 });
    const { positions } = fitPlant(itemShape("fern", fern.seed, MATURE_MS), fern, { soil: state.soil });
    const ground = soilHeight(state.soil, fern.x, fern.z);
    for (let i = 0; i < positions.length; i += 3) {
      const y = ground + positions[i + 1]!;
      if (y > vessel.rim) {
        expect(vessel.closed).toBeFalsy();
        continue;
      }
      expect(fromCore(vessel, fern.x + positions[i]!, fern.z + positions[i + 2]!)).toBeLessThan(innerRadiusAt(vessel, y) + 0.001);
    }
  });
});
