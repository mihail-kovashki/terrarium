import { describe, expect, it } from "vitest";
import { clothOf } from "../src/render/flutter";

describe("cloth in the wind", () => {
  const points = Float32Array.from([
    0, 0.3, 0, // Just below the line
    0, 0.2, 0, // The foot of the shirt
    0.34, 0.2, 0, // A pole
    0.085, 0.09, 0.09, // The pail
    0, 0.34, 0, // Above the line
  ]);

  it("moves only what hangs on the line, and more the lower it hangs", () => {
    const hangs = clothOf("ornament-washing-line", points)!;
    expect(hangs[0]).toBeGreaterThan(0);
    expect(hangs[1]).toBeGreaterThan(hangs[0]! * 3);
    expect([...hangs.slice(2)]).toEqual([0, 0, 0]);
  });

  it("leaves every other model alone", () => {
    expect(clothOf("ornament-windmill-wooden", points)).toBeUndefined();
  });
});
