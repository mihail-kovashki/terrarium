import { describe, expect, it } from "vitest";
import { shore } from "../src/render/air";

const COLUMNS = 7;
/** A sheet with water where there is a w. */
const sheet = (...rows: string[]) => new Float32Array(rows.flatMap((row) => [...row].map((point) => (point === "w" ? 0.1 : -0.1))));

describe("the points around the water", () => {
  it("lie on both sides of its edge, so that all of it is between them", () => {
    const points = shore(sheet(".......", ".......", "...w...", ".......", "......."), COLUMNS);
    expect(points).toEqual([9, 10, 11, 16, 17, 18, 23, 24, 25]);
  });

  it("are those at the glass when the water covers everything", () => {
    expect(shore(sheet("wwwwwww", "wwwwwww", "wwwwwww"), COLUMNS)).toEqual([14, 15, 16, 17, 18, 19, 20]);
  });

  it("are none without water", () => {
    expect(shore(sheet(".......", "......."), COLUMNS)).toEqual([]);
  });
});
