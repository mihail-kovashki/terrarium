import { describe, expect, it } from "vitest";
import { darkAt, lowSunAt, NIGHT_HOUR, NO_GLOWS, readGlows } from "../src/app/evening";

describe("the light of the shelf", () => {
  it("is that of day by day and that of night at night", () => {
    for (const hour of [8, 12, 13.5, 18]) expect(darkAt(hour)).toBe(0);
    for (const hour of [0, 3, NIGHT_HOUR, 23.9]) expect(darkAt(hour)).toBe(1);
  });

  it("never jumps, not at noon or midnight either", () => {
    for (let hour = 0; hour < 24; hour += 0.05) {
      const next = (hour + 0.05) % 24;
      expect(Math.abs(darkAt(next) - darkAt(hour))).toBeLessThan(0.06);
      expect(Math.abs(lowSunAt(next) - lowSunAt(hour))).toBeLessThan(0.06);
    }
  });

  it("has a low sun only in the morning and in the evening", () => {
    expect([lowSunAt(13), lowSunAt(NIGHT_HOUR), lowSunAt(2)]).toEqual([0, 0, 0]);
    expect(lowSunAt(18.7)).toBe(1);
  });
});

describe("what glows in a picture", () => {
  it("comes back as it was kept, and what can't be read glows nowhere", () => {
    const glows = { lamps: [{ x: 0.5, y: 0.6, color: "#ffb65c", strength: 0.3 }], flies: [] };
    expect(readGlows(JSON.stringify(glows))).toEqual(glows);
    for (const text of [null, "", "{", "null", "[]", '{"lamps":1}']) expect(readGlows(text)).toEqual(NO_GLOWS);
  });
});
