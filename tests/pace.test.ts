import { describe, expect, it } from "vitest";
import { createSharpness } from "../src/app/pace";

/** Draws for so many seconds on a computer that needs `cost` milliseconds at full sharpness, on a screen that shows a picture every `every`. */
function draw(pace: ReturnType<typeof createSharpness>, seconds: number, cost: number, every = 1000 / 60, full = 2) {
  for (let gone = 0; gone < seconds * 1000; ) {
    const needed = cost * (pace.sharpness() / full) ** 2;
    const frame = Math.max(Math.ceil(needed / every - 1e-6), 1) * every;
    pace.frame(frame);
    gone += frame;
  }
}
const make = (density = 2, small = false) => createSharpness(density, small, () => {});

describe("how sharply the jar is drawn", () => {
  it("stays sharp where drawing keeps up", () => {
    const pace = make();
    draw(pace, 120, 12);
    expect(pace.sharpness()).toBe(2);
  });

  it("gives way within a few seconds on a slow laptop, only as far as it has to", () => {
    const pace = make();
    draw(pace, 2, 30);
    expect(pace.sharpness()).toBe(2);
    draw(pace, 6, 30);
    expect(pace.sharpness()).toBeLessThan(2);
    expect(pace.sharpness()).toBeGreaterThanOrEqual(1.2);
  });

  it("helps on a plain screen too, where nothing is drawn twice as fine", () => {
    const pace = make(1);
    draw(pace, 15, 45, 1000 / 60, 1);
    expect(pace.sharpness()).toBe(0.8);
  });

  it("does not mind being held up for a moment", () => {
    const pace = make();
    draw(pace, 1.5, 60);
    draw(pace, 5, 8);
    draw(pace, 1.5, 60);
    expect(pace.sharpness()).toBe(2);
  });

  it("is sharp again when only the screen is slow, as when saving battery", () => {
    const pace = make();
    draw(pace, 30, 5, 1000 / 30);
    expect(pace.sharpness()).toBe(2);
  });

  it("tries once more after keeping up for a while, and leaves it at that", () => {
    const seen: number[] = [];
    const pace = createSharpness(2, false, () => seen.push(pace.sharpness()));
    draw(pace, 8, 30);
    const settled = pace.sharpness();
    draw(pace, 60, 30);
    expect(seen).toContain(settled);
    expect(pace.sharpness()).toBe(settled);
    const changes = seen.length;
    draw(pace, 300, 30);
    expect(seen.length).toBe(changes);
  });

  it("takes no pause for a slow frame", () => {
    const pace = make();
    for (let i = 0; i < 100; i++) pace.frame(5000);
    expect(pace.sharpness()).toBe(2);
  });
});
