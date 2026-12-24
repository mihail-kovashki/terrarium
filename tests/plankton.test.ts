import type * as THREE from "three";
import { describe, expect, it } from "vitest";
import { nightAt } from "../src/app/extras/plankton";
import { LANDSCAPES, landscapeOf, newJar, vesselOf, waterOf } from "../src/landscape";
import { createPlankton } from "../src/render/plankton";
import { soilHeight } from "../src/sim/soil";
import { standingWater } from "../src/sim/water";

const settled = (name: string) => {
  const { soil, seed } = newJar(name, 7, 0, vesselOf(name));
  const water = standingWater(soil, null, waterOf(landscapeOf(name)));
  const plankton = createPlankton();
  plankton.settle(soil, water, seed);
  plankton.glow(1, 0);
  const { position, glow } = plankton.points.geometry.attributes as { position: THREE.BufferAttribute; glow: THREE.BufferAttribute };
  const places = Array.from({ length: glow.count }, (_, i) => i).filter((i) => glow.getX(i) > 0).map((i) => ({ x: position.getX(i), y: position.getY(i), z: position.getZ(i) }));
  return { soil, water: water!, plankton, places };
};

describe("plankton", () => {
  it("glows in every landscape by the sea or under it, and only in the water", () => {
    const seas = [...LANDSCAPES].filter(([, { sea }]) => sea).map(([name]) => name);
    expect(seas.length).toBeGreaterThan(5);
    for (const name of seas) {
      const { soil, water, places, plankton } = settled(name);
      expect(places.length, name).toBeGreaterThan(20);
      for (const { x, y, z } of places) {
        expect(soilHeight(soil, x, z), name).toBeLessThan(water);
        expect(y, name).toBeLessThan(water + 0.01);
      }
      expect(plankton.middles().length, name).toBeGreaterThan(0);
    }
  });

  it("is not there by day, or once the water is gone", () => {
    const { plankton, soil } = settled("blue-hole");
    expect(plankton.points.visible).toBe(true);
    plankton.glow(0, 0);
    expect(plankton.points.visible).toBe(false);
    plankton.settle(soil, undefined, 7);
    plankton.glow(1, 0);
    expect(plankton.points.visible).toBe(false);
  });

  it("waits for the night, and stays away where it is never dark", () => {
    const [atoll, stars, forest] = ["blue-hole", "star-desert", "mossy-forest"].map(landscapeOf);
    expect([12, 23].map((hour) => nightAt(atoll!, hour))).toEqual([0, 1]);
    expect(nightAt({ ...stars!, sea: true }, 23)).toBe(0);
    expect(nightAt(forest!, 23)).toBe(0);
  });
});
