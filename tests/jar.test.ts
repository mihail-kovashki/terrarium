import { expect, it } from "vitest";
import { innerRadiusAt, JAR } from "../src/sim/jar";

it("knows how wide the jar is inside", () => {
  expect(innerRadiusAt(1.2)).toBeCloseTo(JAR.innerRadius);
  expect(innerRadiusAt(JAR.rim)).toBeLessThan(JAR.innerRadius);
  expect(innerRadiusAt(JAR.floor - 0.01)).toBe(0);
  expect(innerRadiusAt(JAR.rim + 0.01)).toBe(0);
});
