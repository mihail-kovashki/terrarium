import { expect, it } from "vitest";
import { JAR } from "../src/sim/jar";
import { FLOOR, innerRadiusAt } from "../src/sim/vessel";

it("knows how wide the jar is inside", () => {
  expect(innerRadiusAt(JAR, 1.2)).toBeCloseTo(JAR.innerRadius);
  expect(innerRadiusAt(JAR, JAR.rim)).toBeLessThan(JAR.innerRadius);
  expect(innerRadiusAt(JAR, FLOOR - 0.01)).toBe(0);
  expect(innerRadiusAt(JAR, JAR.rim + 0.01)).toBe(0);
});
