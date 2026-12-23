import { describe, expect, it } from "vitest";
import { allModels } from "../src/app/models";
import { restingPose } from "../src/sim/ground";
import { footprintOf } from "../src/sim/footprints";
import { fitPlacement, nextItem } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { createSoil, pullSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const FIRST = /^(rock-(river|craggy|layered)|wood-(forest|driftwood|root))-/;
const measured = allModels().filter((name) => footprintOf(name));

describe("the room a model takes", () => {
  it("is known for every model but the first ones, which keep to the outline of their kind", () => {
    expect(allModels().filter((name) => !footprintOf(name)).every((name) => FIRST.test(name))).toBe(true);
    expect(measured.some((name) => FIRST.test(name))).toBe(false);
  });

  it("keeps every part of a model inside the glass, whichever way it is turned", () => {
    for (const name of measured) {
      const kind = name.split("-")[0]!;
      for (let turn = 0; turn < 6; turn += 0.7) {
        const { x, z, scale } = fitPlacement(JAR, kind, { x: 3, z: 1, turn, scale: 1.2, tilt: null, lift: 0 }, name);
        for (const [px, pz] of footprintOf(name)!.outline) {
          const [ox, oz] = [px * scale, pz * scale];
          const far = Math.hypot(x + ox * Math.cos(turn) + oz * Math.sin(turn), z - ox * Math.sin(turn) + oz * Math.cos(turn));
          expect(far, name).toBeLessThan(JAR.innerRadius + 0.01);
        }
      }
    }
  });

  it("lets tall things stand upright on a slope", () => {
    const state = createJar(1, 0);
    const slope = pullSoil(createSoil(1), 0.35, 0, 0.4);
    for (const name of measured) {
      const { height, base } = footprintOf(name)!;
      if (height < 3 * Math.min(...base)) continue;
      const item = nextItem(state, name.split("-")[0]!, { x: 0.1, z: 0, turn: 0, scale: 1 }, [name]);
      expect(restingPose(slope, item).up[1], name).toBeGreaterThan(0.93);
    }
  });
});
