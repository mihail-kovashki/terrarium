import { describe, expect, it } from "vitest";
import { createHandSounds, STROKES, strokeOf, TOUCHES, type Touch } from "../src/app/handSounds";
import { groundAt, OWN_GROUND, pour, type Bed } from "../src/sim/layers";
import { createSoil } from "../src/sim/soil";

describe("what the hand is heard to do", () => {
  it("follows the tool and the material", () => {
    expect(strokeOf({ tool: "rake", on: "white-sand" }, "soil")).toBe("sand raked");
    expect(strokeOf({ tool: "pours", on: "soil" }, "sand")).toBe("soil poured");
    expect(strokeOf({ tool: "spoon", on: "red-clay" }, "sand")).toBe("soil poured");
  });

  it("asks the landscape about its own ground", () => {
    expect(strokeOf({ tool: "rake", on: OWN_GROUND }, "sand")).toBe("sand raked");
    expect(strokeOf({ tool: "rake", on: OWN_GROUND }, "soil")).toBe("soil raked");
  });

  it("leaves stones, moss and snow to the sound made in code", () => {
    for (const on of ["pebbles", "charcoal", "moss"]) expect(strokeOf({ tool: "spoon", on }, "sand")).toBeUndefined();
    expect(strokeOf({ tool: "rake", on: OWN_GROUND }, "snow")).toBeUndefined();
  });

  it("never plays the same take twice in a row", () => {
    const hand = createHandSounds();
    for (const touch of Object.keys(TOUCHES) as Touch[]) {
      const heard = Array.from({ length: 60 }, () => hand.take(touch).from);
      expect(heard.every((from, i) => from !== heard[i + 1])).toBe(true);
      expect(new Set(heard).size).toBe(TOUCHES[touch].takes.length);
    }
  });

  it("has no two sounds in the same part of the recording", () => {
    const parts = [...Object.values(STROKES).map(({ from, to }) => [from, to] as const), ...Object.values(TOUCHES).flatMap(({ takes }) => takes)].sort((a, b) => a[0] - b[0]);
    parts.forEach(([from, to], i) => {
      expect(to).toBeGreaterThan(from);
      if (i > 0) expect(from).toBeGreaterThanOrEqual(parts[i - 1]![1]);
    });
  });
});

it("knows what lies on top at a place", () => {
  const bed: Bed = { soil: createSoil(1), layers: [], scatter: [], lines: [], furrows: [], trails: [] };
  expect(groundAt(bed, 0.3, 0.2)).toBe(OWN_GROUND);
  const poured = pour(bed, "sand", { x: 0.3, z: 0.2, reach: 0.3, strength: 1, seconds: 0.3, level: 0 });
  expect(groundAt(poured, 0.3, 0.2)).toBe("sand");
  expect(groundAt(poured, -0.6, -0.4)).toBe(OWN_GROUND);
});
