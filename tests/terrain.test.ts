import { describe, expect, it } from "vitest";
import { JAR } from "../src/sim/jar";
import { soilHeight } from "../src/sim/soil";
import { layTerrain, placeIn } from "../src/sim/terrain";

describe("a footprint", () => {
  const depthAt = (x: number, z: number) => {
    const at = (features: Parameters<typeof layTerrain>[1]) => soilHeight(layTerrain(7, features), x, z);
    return at([]) - at([{ kind: "foot", x: 0, z: 0, towards: 90, length: 1.2, depth: 0.15 }]);
  };

  it("is pressed into the ground, and leaves everything around it alone", () => {
    const { x, z } = placeIn(JAR, 0, -0.18);
    expect(depthAt(x, z)).toBeGreaterThan(0.12);
    const aside = placeIn(JAR, 0.8, 0);
    expect(depthAt(aside.x, aside.z)).toBeCloseTo(0, 5);
  });
});
