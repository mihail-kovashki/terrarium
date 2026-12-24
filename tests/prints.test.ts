import { describe, expect, it } from "vitest";
import { printFor } from "../src/app/prints";
import { DAY_MS } from "../src/sim/growth";

const back = { away: DAY_MS, age: 2 * DAY_MS, things: 12, remembers: true, waiting: () => true };

describe("the small picture beside the jar", () => {
  it("is of today on one of the first returns", () => {
    expect(printFor(back)).toBe("picture");
    expect(printFor({ ...back, remembers: false })).toBe("picture");
  });

  it("is of the first day once a week has passed", () => {
    expect(printFor({ ...back, age: 8 * DAY_MS })).toBe("first day");
    expect(printFor({ ...back, age: 8 * DAY_MS, remembers: false })).toBe("picture");
  });

  it.each([
    ["the page was only loaded again", { away: DAY_MS / 100 }],
    ["the jar was begun today", { age: DAY_MS / 2 }],
    ["there is little in it", { things: 3 }],
    ["both were found already", { waiting: () => false }],
  ])("isn't there when %s", (_, changed) => {
    expect(printFor({ ...back, ...changed })).toBeUndefined();
  });
});
