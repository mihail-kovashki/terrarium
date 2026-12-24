import { describe, expect, it } from "vitest";
import { fitShelf, rowsOf, wallpaperSize } from "../src/app/shelfPicture";

describe("a picture of the shelf", () => {
  const jars = (count: number) => Array.from({ length: count }, (_, i) => 200 + (i % 3) * 30);

  it("has everything on it once, in order, and inside its edges", () => {
    for (const count of [1, 2, 6, 12, 40]) {
      for (const [wide, tall] of [[3456, 2234], [1290, 2796]] as const) {
        const widths = jars(count);
        const { scale, rows } = fitShelf(widths, wide, tall);
        expect(rows.flat()).toEqual(widths.map((_, i) => i));
        for (const row of rows) expect(row.reduce((sum, i) => sum + widths[i]!, 0) * scale).toBeLessThan(wide);
        expect(rows.length * 340 * scale).toBeLessThan(tall);
      }
    }
  });

  it("leaves nobody alone in the last row when that can be helped", () => {
    expect(rowsOf([200, 200, 200, 200, 200], 1000).map(({ length }) => length)).toEqual([4, 1]);
    expect(fitShelf(jars(5), 1800, 1800).rows.map(({ length }) => length)).toEqual([3, 2]);
  });

  it("is as large as a screen, and never small", () => {
    expect(wallpaperSize({ width: 1728, height: 1117 }, 2)).toEqual([3456, 2234]);
    expect(wallpaperSize({ width: 1280, height: 720 }, 1)).toEqual([2560, 1440]);
    expect(Math.max(...wallpaperSize({ width: 5120, height: 2880 }, 2))).toBe(3840);
  });
});
