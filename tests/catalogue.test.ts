import { describe, expect, it } from "vitest";
import { familiesOf, FOR_THIS_PLACE, groupsOf, inFamily, inGroup, matching } from "../src/app/catalogue";
import { LATEST, withLatest } from "../src/app/itemBar";
import { FAMILIES, modelsOf } from "../src/app/models";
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

  it("begins with what suits the landscape, and still has everything", () => {
    const { more, nearest } = offers("sunken-reef");
    expect(groupsOf(more, nearest)[0]).toBe("water");
    expect(inGroup(more, undefined, nearest)[0]!.group).toBe("water");
    expect(names(inGroup(more, undefined, nearest)).sort()).toEqual(names(more).sort());
  });

  it("finds things by any part of their name or group", () => {
    expect(names(matching(everything, "RIFTW"))).toEqual(["wood-driftwood"]);
    expect(names(matching(everything, "wood weathered"))).toEqual(["wood-root"]);
    expect(names(matching(everything, " "))).toEqual(names(everything));
    expect(matching(everything, "submarine")).toEqual([]);
    expect(names(matching(inGroup(everything, undefined), "fern")).slice(0, 3)).toEqual(["bronze-fern", "fern", "tree-fern"]);
  });

  it("finds things by other words for them", () => {
    expect(names(matching(everything, "train"))).toEqual(["ornament-rail"]);
    expect(names(matching(everything, "house"))).toContain("ornament-cottage");
    expect(names(matching(everything, "bone"))).toEqual(["ornament-bones", "ornament-whale", "ornament-skull"]);
  });

  it("has no group that takes long to look through, and no ornament without one", () => {
    for (const group of groupsOf(everything)) expect(inGroup(everything, group).length, group).toBeLessThanOrEqual(18);
    expect(groupsOf(everything)).not.toContain("ornaments");
  });

  it("sorts everything into a few families for the bench", () => {
    const offered = offers("forest");
    const [place, ...families] = familiesOf(everything);
    expect(place).toBe(FOR_THIS_PLACE);
    expect(families.length).toBeLessThanOrEqual(6);
    expect(names(families.flatMap((family) => inFamily(offered, family))).sort()).toEqual(names(everything).sort());
  });

  it("begins with what lies on the bench, and shows nothing twice", () => {
    const offered = offers("red-canyon");
    const suits = names(inFamily(offered, FOR_THIS_PLACE));
    expect(suits.slice(0, offered.first.length)).toEqual(names(offered.first));
    expect(new Set(suits).size).toBe(suits.length);
    expect(suits.length).toBeGreaterThan(offered.first.length);
  });
});

describe("the small pictures", () => {
  const drawn = Object.keys(import.meta.glob("../public/thumbs/*.webp", { query: "?url" }));

  it("show every shape that a player can choose between", () => {
    const wanted = FAMILIES.filter(({ shapes }) => shapes.length > 1).flatMap(modelsOf);
    const missing = wanted.filter((model) => !drawn.includes(`../public/thumbs/${model}.webp`));
    expect(missing, "python3 assets-src/build.py --pictures makes them").toEqual([]);
  });
});

describe("what was taken from the catalogue last", () => {
  const { first, more } = offers("forest");
  const taken = more.slice(0, 5);

  it("stays at hand, newest first, and only a few of it", () => {
    const latest = taken.reduce<readonly (typeof taken)[number][]>((list, offer) => withLatest(list, offer, first), []);
    expect(names(latest)).toEqual(names(taken.slice(-LATEST).reverse()));
  });

  it("moves nothing that is in the bar already", () => {
    const latest = [taken[0]!, taken[1]!];
    expect(withLatest(latest, taken[1]!, first)).toBe(latest);
    expect(withLatest(latest, first[0]!, first)).toBe(latest);
  });
});
