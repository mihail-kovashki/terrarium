import { describe, expect, it } from "vitest";
import { groundHeight, heightsOf, layOut, type Ground } from "../src/sim/ground";
import { nextItem } from "../src/sim/items";
import { itemShape } from "../src/sim/shapes";
import { createSoil, pullSoil, soilHeight, soilSampler } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { FLOOR, innerRadiusAt, narrowestRadius, pullIn } from "../src/sim/vessel";
import { VESSELS } from "../src/sim/vessels";

/** Places all over a vessel and beyond its glass. */
const places = ({ half }: { half: { x: number; z: number } }) =>
  Array.from({ length: 600 }, (_, i): [number, number] => [Math.sin(i * 12.9898) * half.x * 1.3, Math.cos(i * 78.233) * half.z * 1.3]);

describe.each([...VESSELS.values()])("the quick ways to feel the ground in a $name", (vessel) => {
  const soil = pullSoil(createSoil(3, vessel), 0.2, 0.1, 0.4);
  const state = createJar(3, 0);
  const things = (["rock", "wood", "rock"] as const).map((kind, i) => {
    const item = { ...nextItem(state, kind, { x: i * 0.25 - 0.25, z: 0.1 * i, scale: 1.2 }), id: i + 1 };
    return { item, shape: itemShape(kind, item.seed, 0) };
  });
  const { ground } = layOut(soil, things);
  const grounds: Record<string, Ground> = {
    "bare soil": { soil },
    "stones and wood": ground,
    "level ground": { soil, level: 0.7 },
    "a foot that climbs": { ...ground, root: { x: 0.1, y: soilHeight(soil, 0.1, 0), z: 0 } },
  };

  it.each(Object.entries(grounds))("are exact on %s", (_, one) => {
    const quick = heightsOf(one);
    for (const [x, z] of places(vessel)) {
      const inside = pullIn(vessel, x, z, vessel.innerRadius);
      expect(quick(x, z)).toBe(groundHeight(one, ...inside));
    }
  });

  it("are exact for places that are asked about again and again", () => {
    const at = places(vessel);
    const quick = soilSampler(vessel, at);
    at.forEach(([x, z], i) => expect(quick(soil, i)).toBe(soilHeight(soil, x, z)));
  });

  it("know how close to the core the glass ever comes", () => {
    const least = narrowestRadius(vessel);
    for (let y = FLOOR + 0.001; y <= vessel.rim; y += 0.004) expect(innerRadiusAt(vessel, y)).toBeGreaterThanOrEqual(least - 1e-9);
  });
});
