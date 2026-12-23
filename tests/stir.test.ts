import { describe, expect, it } from "vitest";
import { drawEvery } from "../src/app/stir";

const specks = { color: "#fff", count: 9, size: 0.1, from: 0, to: 1 };

describe("how often a moving jar is drawn", () => {
  it("is less often in a breeze than in a storm", () => {
    expect(drawEvery({})).toBeGreaterThan(drawEvery({ wind: { strength: 1 } }));
    expect(drawEvery({ wind: { strength: 1 } })).toBeGreaterThan(drawEvery({ wind: { strength: 2.2, pace: 1.7 } }));
  });

  it("is less often for fireflies than for snow", () => {
    expect(drawEvery({ specks })).toBeGreaterThan(drawEvery({ specks: { ...specks, moves: -0.1 } }));
  });

  it("is never slower than 15 pictures a second, or quicker than 30", () => {
    for (const strength of [0, 0.5, 1, 3]) {
      expect(drawEvery({ wind: { strength } })).toBeGreaterThan(30);
      expect(drawEvery({ wind: { strength } })).toBeLessThan(1000 / 15);
    }
  });
});
