import { describe, expect, it } from "vitest";
import { createSharpness, type Found } from "../src/app/pace";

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

  describe("on the next visit", () => {
    /** A browser that several visits share, and how much of a visit was not smooth, in seconds. */
    const browser = () => {
      let kept: Found | undefined;
      return {
        visit: (density = 2) => createSharpness(density, false, () => {}, { read: () => kept, keep: (found) => void (kept = found) }),
        kept: () => kept,
      };
    };
    const jerky = (pace: ReturnType<typeof createSharpness>, seconds: number, cost: number, full = 2) => {
      let sum = 0;
      for (let gone = 0; gone < seconds; gone += 0.1) {
        if (cost * (pace.sharpness() / full) ** 2 > 24) sum += 0.1;
        draw(pace, 0.1, cost, 1000 / 60, full);
      }
      return sum;
    };

    it("begins where a slow laptop ended", () => {
      const { visit } = browser();
      const first = visit();
      expect(jerky(first, 12, 60)).toBeGreaterThan(3);
      const second = visit();
      expect(second.sharpness()).toBe(first.sharpness());
      // Trying once whether it could be sharper takes a second.
      expect(jerky(second, 60, 60)).toBeLessThan(2);
      expect(second.sharpness()).toBe(first.sharpness());
    });

    it("is as sharp as can be within half a minute when the last visit was only a slow day", () => {
      const { visit, kept } = browser();
      draw(visit(), 12, 200);
      expect(kept()?.sharpness).toBe(0.8);
      const pace = visit();
      draw(pace, 30, 8);
      expect(pace.sharpness()).toBe(2);
      expect(kept()).toBeUndefined();
    });

    it("stays at the last step on a very slow one, and is sharp when only the battery is saved", () => {
      const { visit } = browser();
      draw(visit(), 15, 200);
      const slow = visit();
      expect(jerky(slow, 4, 200)).toBeGreaterThan(0);
      expect(slow.sharpness()).toBe(0.8);
      draw(slow, 60, 200);
      expect(slow.sharpness()).toBe(0.8);
      const saving = visit();
      draw(saving, 5, 5, 1000 / 30);
      expect(saving.sharpness()).toBe(2);
    });

    it("begins anew on another screen", () => {
      const { visit } = browser();
      draw(visit(), 12, 60);
      expect(visit(1.5).sharpness()).toBe(1.5);
    });
  });
});
