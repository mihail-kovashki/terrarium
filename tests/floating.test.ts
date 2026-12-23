import { describe, expect, it } from "vitest";
import { layOut, type Thing } from "../src/sim/ground";
import { nextItem } from "../src/sim/items";
import { rock } from "../src/sim/shapes/rock";
import { createSoil, soilHeight } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const soil = createSoil(3);
const bed = soilHeight(soil, 0, 0);
// Any small shape will do. What matters is the model's name.
const small = { ...rock(1), positions: rock(1).positions.map((value) => value * 0.3) };
const thing = (model: string | null, id: number, x = 0): Thing => ({
  item: { ...nextItem(createJar(1, 0), "ornament", { x, z: 0, turn: 0, scale: 1 }), id, model },
  shape: small,
});
const boat = (id: number, x?: number) => thing("ornament-paperboat-plain", id, x);

describe("something that floats", () => {
  it("lies level on deep water, and rises and sinks with it", () => {
    const at = (water: number) => layOut(soil, [boat(1)], water).poses.get(1)!;
    expect(at(bed + 0.5).up).toEqual([0, 1, 0]);
    expect(at(bed + 0.6).y - at(bed + 0.5).y).toBeCloseTo(0.1, 6);
    expect(at(bed + 0.5).y).toBeLessThan(bed + 0.5);
  });

  it("rests on the ground in shallow water and in a dry jar, as anything else does", () => {
    const dry = layOut(soil, [boat(1)]).poses.get(1);
    expect(layOut(soil, [boat(1)], bed + 0.005).poses.get(1)).toEqual(dry);
  });

  it("holds nothing up, so that plants below it grow on the bed", () => {
    const { ground } = layOut(soil, [boat(1)], bed + 0.6);
    expect(ground.lift!.every((height) => height === 0)).toBe(true);
  });

  it("leaves everything else on the bed", () => {
    const stone = thing("ornament-pot-up", 2, 0.4);
    expect(layOut(soil, [stone], bed + 0.6).poses.get(2)).toEqual(layOut(soil, [stone]).poses.get(2));
  });
});
