import { describe, expect, it } from "vitest";
import { wheelOfPinch } from "../src/app/pinch";
import { tint } from "../src/app/tint";
import { LANDSCAPES } from "../src/landscape";

const tinted = (rgb: readonly number[], filter: string) => {
  const data = new Uint8ClampedArray([...rgb, 255]);
  tint({ data }, filter);
  return [...data];
};

describe("a pinch in Safari", () => {
  it("comes closer when the fingers move apart, and goes back the same way", () => {
    expect(wheelOfPinch(1, 1.5)).toBeLessThan(0);
    expect(wheelOfPinch(1, 1.5) + wheelOfPinch(1.5, 1)).toBeCloseTo(0);
  });
});

describe("a filter worked out by hand", () => {
  it("does what the filters in CSS do", () => {
    expect(tinted([200, 100, 50], "saturate(0)")).toEqual([118, 118, 118, 255]);
    expect(tinted([200, 100, 50], "brightness(0.5)")).toEqual([100, 50, 25, 255]);
    expect(tinted([200, 100, 50], "contrast(2)")).toEqual([255, 72, 0, 255]);
    expect(tinted([200, 100, 50], "")).toEqual([200, 100, 50, 255]);
  });

  it("knows every filter that a landscape uses", () => {
    const names = [...LANDSCAPES.values()].flatMap(({ filter = "" }) => filter.match(/[a-z-]+(?=\()/g) ?? []);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(["saturate", "contrast", "brightness", "sepia"]).toContain(name);
  });
});
