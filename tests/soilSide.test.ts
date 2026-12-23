import { describe, expect, it } from "vitest";
import { createSoilView } from "../src/render/soil";
import { createSoil } from "../src/sim/soil";
import { innerRadiusAt } from "../src/sim/vessel";
import { VESSELS } from "../src/sim/vessels";

describe("the soil's side", () => {
  // Where it cuts across a bend, the water behind it shows through as a dark hole.
  it.each([...VESSELS.values()].filter(({ name }) => name !== "tank").map((vessel) => [vessel.name, vessel] as const))(
    "follows the glass of the %s",
    (_, vessel) => {
      const { geometry } = createSoilView(createSoil(1, vessel)).mesh;
      const at = geometry.getAttribute("position");
      const normal = geometry.getAttribute("normal");
      const side = [...Array(at.count).keys()].filter((i) => normal.getY(i) === 0 && Math.abs(at.getZ(i)) < 1e-6 && at.getX(i) > 0);
      const points = side.map((i) => ({ y: at.getY(i), r: at.getX(i) })).sort((a, b) => a.y - b.y);
      expect(points.length).toBeGreaterThan(4);
      const wider = points.at(-1)!.r / innerRadiusAt(vessel, points.at(-1)!.y);
      points.slice(1).forEach((upper, i) => {
        const lower = points[i]!;
        for (const part of [0.25, 0.5, 0.75]) {
          const glass = innerRadiusAt(vessel, lower.y + (upper.y - lower.y) * part) * wider;
          expect(glass - (lower.r + (upper.r - lower.r) * part)).toBeLessThan(0.004);
        }
      });
    },
  );
});
