import { describe, expect, it } from "vitest";
import { wantsName } from "../src/app/naming";

const HOUR = 60 * 60_000;
const back = { away: 20 * HOUR, things: 3, name: "", offered: false };

describe("offering a name", () => {
  it("happens on the first return to a jar without one", () => {
    expect(wantsName(back)).toBe(true);
  });

  it.each([
    ["the page was only loaded again", { away: HOUR / 60 }],
    ["nothing stands in the jar", { things: 0 }],
    ["it has a name", { name: "Grandmother's fern" }],
    ["it was offered before", { offered: true }],
  ])("does not happen when %s", (_, changed) => {
    expect(wantsName({ ...back, ...changed })).toBe(false);
  });
});
