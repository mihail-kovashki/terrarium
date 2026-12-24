import { describe, expect, it } from "vitest";
import { sheetsFor } from "../src/render/air";

describe("the sheets of mist", () => {
  it("are fewer for faint mist, and all of them for dense mist", () => {
    expect(sheetsFor(0.12)).toBe(10);
    expect(sheetsFor(0.16)).toBe(13);
    for (const amount of [0.2, 0.8, 2.6]) expect(sheetsFor(amount)).toBe(15);
  });

  it("never get fewer as mist gets denser", () => {
    const counts = Array.from({ length: 60 }, (_, i) => sheetsFor(i * 0.05));
    expect(counts.every((count, i) => i === 0 || count >= counts[i - 1]!)).toBe(true);
    expect(counts[0]).toBe(5);
  });
});
