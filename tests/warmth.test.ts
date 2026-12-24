import { Color } from "three";
import { expect, it } from "vitest";
import { warmed } from "../src/app/look";
import { LANDSCAPES } from "../src/landscape";

it("takes some blue out of every place's light, and keeps the dark ones dark", () => {
  for (const look of LANDSCAPES.values()) {
    const [before, after] = [new Color(look.light.color), new Color(warmed(look, 1).light.color)];
    expect(after.b).toBeLessThan(before.b);
    expect(after.r).toBeGreaterThanOrEqual(before.r - 0.01);
    const top = (one: typeof look) => new Color(typeof one.backdrop === "string" ? one.backdrop : one.backdrop.top);
    expect(top(warmed(look, 1)).getHSL({ h: 0, s: 0, l: 0 }).l).toBeLessThan(top(look).getHSL({ h: 0, s: 0, l: 0 }).l + 0.06);
    // Nothing else of the place changes.
    expect({ ...warmed(look, 0.5), light: 0, backdrop: 0 }).toEqual({ ...look, light: 0, backdrop: 0 });
  }
});
