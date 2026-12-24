import { describe, expect, it } from "vitest";
import { clodAt } from "../src/render/dug";

const clods = [0, 0.5, 1].flatMap((late) => [0.12, 0.6, 1].map((back) => ({ heaped: 1.1, back, late, hops: 0.3 })));

describe("the earth around a plant that is put in", () => {
  it("lies around the hollow for as long as the plant is held", () => {
    for (const clod of clods) expect(clodAt(clod, 60, undefined)).toEqual(clodAt(clod, 1, undefined));
    for (const clod of clods) expect(clodAt(clod, 1, undefined).out).toBeCloseTo(1.1);
  });

  it("goes on from where it lay when the tweezers let go", () => {
    for (const clod of clods) {
      const [held, freed] = [clodAt(clod, 1, undefined), clodAt(clod, 1, 0)];
      expect(freed.out).toBeCloseTo(held.out);
      expect(freed.up).toBeCloseTo(held.up);
    }
  });

  it("is a mound that is highest at the stem, and level in the end", () => {
    const near = (back: number, closed: number) => clodAt({ heaped: 1.1, back, late: 0.5, hops: 0.3 }, 2, closed);
    expect(near(0.12, 1.5).up).toBeGreaterThan(near(0.6, 1.5).up);
    expect(near(0.12, 1.5).out).toBeCloseTo(0.12);
    for (const back of [0.12, 0.6, 1]) expect(near(back, 10)).toMatchObject({ up: 0, left: 0 });
  });
});
