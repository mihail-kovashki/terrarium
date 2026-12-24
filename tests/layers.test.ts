import { describe, expect, it } from "vitest";
import { dabBed, MOST_LAYERS, paint, pour, SKIN, surfaceAt, type Bed } from "../src/sim/layers";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";
import { createSoil, soilHeight, soilPoint } from "../src/sim/soil";

const soil = createSoil(1);
const bare: Bed = { soil, layers: [], scatter: [], lines: [], furrows: [], trails: [] };
const middle = (soil.heights.length - 1) / 2;
const edge = soil.heights.findIndex((_, at) => {
  const { x, z } = soilPoint(soil.vessel, at);
  return Math.hypot(x + 0.9, z) < 0.05;
});
type Work = (bed: Bed, dab: Parameters<typeof pour>[2]) => Bed;
const hold = (bed: Bed, work: Work, seconds = 1, dab = {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    bed = work(bed, { x: 0, z: 0, reach: 0.5, strength: 0.5, seconds: 1 / 60, level: 0.4, ...dab });
  }
  return bed;
};
const poured = (material: string): Work => (bed, dab) => pour(bed, material, dab);
const painted = (material: string): Work => (bed, dab) => paint(bed, material, dab);
const thick = ({ layers }: Bed, at = middle) => layers.reduce((sum, { thickness }) => sum + thickness[at]!, 0);

describe("layers of ground", () => {
  it("raises the ground by exactly what is poured, and only there", () => {
    const sand = hold(bare, poured("sand"));
    expect(thick(sand)).toBeGreaterThan(0.1);
    expect(thick(sand)).toBeCloseTo(soilHeight(sand.soil, 0, 0) - soilHeight(soil, 0, 0), 2);
    expect(surfaceAt(sand.layers, middle)).toBe("sand");
    expect(surfaceAt(sand.layers, edge)).toBeUndefined();
  });

  it("lies in the order it was poured, and digging uncovers it again", () => {
    let bed = hold(hold(bare, poured("sand"), 0.5), poured("gravel"), 0.5);
    expect(bed.layers.map(({ material }) => material)).toEqual(["sand", "gravel"]);
    const seen: (string | undefined)[] = [];
    for (let i = 0; i < 90; i++) {
      bed = hold(bed, (now, dab) => dabBed(now, "lower", dab), 0.03);
      const top = surfaceAt(bed.layers, middle);
      if (seen.at(-1) !== top || i === 0) seen.push(top);
    }
    expect(seen).toEqual(["gravel", "sand", undefined]);
  });

  it("uses one layer for what is poured side by side", () => {
    let bed = hold(bare, poured("sand"), 0.3, { x: -0.6, reach: 0.3 });
    bed = hold(bed, poured("gravel"), 0.3, { x: 0.6, reach: 0.3 });
    bed = hold(bed, poured("sand"), 0.3, { x: -0.5, reach: 0.3 });
    expect(bed.layers).toHaveLength(2);
  });

  it("never has more layers than can be drawn", () => {
    let bed = bare;
    for (let i = 0; i < 40; i++) bed = hold(bed, poured(i % 2 ? "sand" : "gravel"), 0.05);
    expect(bed.layers).toHaveLength(MOST_LAYERS);
  });

  it("paints the surface without changing its height", () => {
    let bed = hold(hold(bare, poured("sand")), painted("moss"));
    expect(soilHeight(bed.soil, 0, 0)).toBe(soilHeight(hold(bare, poured("sand")).soil, 0, 0));
    expect(surfaceAt(bed.layers, middle)).toBe("moss");
    expect(bed.layers.at(-1)!.thickness[middle]).toBeCloseTo(SKIN, 2);
    bed = hold(bed, painted("sand"));
    expect(surfaceAt(bed.layers, middle)).toBe("sand");
  });
});

it("saves layers exactly, and gives older jars none", () => {
  const state = createJar(1, 0);
  Object.assign(state, hold(hold(state, poured("sand")), painted("something newer")));
  expect(state.layers).toHaveLength(2);
  const text = serialize(state);
  expect(deserialize(text, 0)).toEqual({ ok: true, state });
  const { layers, ...old } = JSON.parse(text);
  expect(layers).toHaveLength(2);
  expect(deserialize(JSON.stringify({ ...old, version: 11 }), 0)).toEqual({ ok: true, state: { ...state, layers: [] } });
});
