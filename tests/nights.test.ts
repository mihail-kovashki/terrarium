import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { mixOf } from "../src/app/soundMix";
import { LANDSCAPES, landscapeOf } from "../src/landscape";
import { atHour } from "../src/render/daylight";

const withNights = [...LANDSCAPES].filter(([, { night }]) => night);

describe("what only a night has", () => {
  it("leaves the day alone", () => {
    for (const [name, look] of withNights) expect(atHour(look, 12).look, name).toBe(look);
  });

  it("belongs to places where a night comes", () => {
    for (const [name, look] of withNights) expect(atHour(look, 23).look, name).not.toBe(look);
  });

  it("brings northern lights over the ice and lit windows to the hills, but only after dark", () => {
    const [bay, hills] = [landscapeOf("iceberg-bay"), landscapeOf("lavender-terraces")];
    for (const hour of [9, 12, 17]) {
      expect(atHour(bay, hour).look.sky?.lights).toBeUndefined();
      expect(atHour(hills, hour).look.sky?.windows).toBeUndefined();
    }
    expect(atHour(bay, 23).look.sky?.lights?.strength).toBeGreaterThan(0.5);
    expect(atHour(bay, 23).fireflies).toBe(0);
    expect(atHour(hills, 23).look.sky?.windows).toBe(1);
  });

  it("lets the mist in the fog forest sink without a jump", () => {
    const fog = landscapeOf("fog-forest");
    const top = (hour: number) => atHour(fog, hour).look.mist!.to;
    expect(top(23)).toBeLessThan(top(12) - 0.3);
    for (let hour = 18; hour < 23; hour += 0.05) expect(Math.abs(top(hour + 0.05) - top(hour))).toBeLessThan(0.06);
    const { r, g, b } = new THREE.Color(atHour(fog, 23).look.mist!.color);
    expect(b).toBeGreaterThan(Math.max(r, g));
  });

  it("lets frogs call from flooded fields and not from a hot spring", () => {
    const at = (name: string, hour: number, water: boolean) => mixOf(landscapeOf(name), { hour, water }).layers;
    expect(at("terraced-rice", 23, false).frogs).toBeGreaterThan(0.5);
    expect(at("terraced-rice", 12, false).frogs).toBe(0);
    expect(at("hot-spring", 23, true).frogs).toBe(0);
    expect(at("whale-fall", 23, false).crickets).toBeGreaterThan(0.5);
  });
});
