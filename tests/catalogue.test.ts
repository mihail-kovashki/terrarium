import { describe, expect, it } from "vitest";
import { groupsOf, inGroup, matching } from "../src/app/catalogue";
import { offers } from "../src/app/offers";

const everything = [...offers("forest").first, ...offers("forest").more];
const names = (list: readonly { name: string }[]) => list.map(({ name }) => name);

describe("the catalogue", () => {
  it("shows everything once, group by group", () => {
    const groups = groupsOf(everything);
    expect(names(groups.flatMap((group) => inGroup(everything, group)))).toEqual(names(inGroup(everything, undefined)));
    expect(names(inGroup(everything, undefined)).sort()).toEqual(names(everything).sort());
  });

  it("puts plants before rocks, and rocks before wood", () => {
    const groups = groupsOf(everything);
    expect(groups.indexOf("rocks")).toBeGreaterThan(groups.indexOf("ground cover"));
    expect(groups.indexOf("wood")).toBeGreaterThan(groups.indexOf("rocks"));
  });

  it("finds things by any part of their name or group", () => {
    expect(names(matching(everything, "CRAGGY R"))).toEqual(["rock-craggy"]);
    expect(names(matching(everything, "wood root"))).toEqual(["wood-root"]);
    expect(names(matching(everything, " "))).toEqual(names(everything));
    expect(matching(everything, "submarine")).toEqual([]);
  });
});
