import { describe, expect, it } from "vitest";
import { strips } from "../src/render/photo";

describe("the strips of a large picture", () => {
  it("cover every row once, from the top", () => {
    let next = 0;
    for (const { top, rows } of strips(3840, 2561)) {
      expect(top).toBe(next);
      expect(rows).toBeGreaterThan(0);
      next += rows;
    }
    expect(next).toBe(2561);
  });

  it("are no larger than a phone can hold", () => {
    for (const { rows } of strips(3840, 2560, 1_000_000)) expect(rows * 3840).toBeLessThanOrEqual(1_000_000);
  });

  it("leave a small picture whole", () => {
    expect(strips(900, 600)).toEqual([{ top: 0, rows: 600 }]);
  });
});
