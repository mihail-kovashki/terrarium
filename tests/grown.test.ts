import { afterEach, describe, expect, it } from "vitest";
import { nameOf, newsOf, pluralOf, sayNews } from "../src/app/findWords";
import { newJar } from "../src/landscape";
import { whatGrew, type Grown } from "../src/sim/grown";
import { DAY_MS, letAge } from "../src/sim/growth";
import { nextItem, placeItem, type Item } from "../src/sim/items";
import { SPECIES } from "../src/sim/species";

/** Plants of these ages in days, as they stand now. */
function planted(...plants: [string, number][]): Item[] {
  const state = newJar("forest", 3, 0);
  plants.forEach(([kind, days], i) => {
    placeItem(state, nextItem(state, kind, { x: Math.cos(i) * 0.5, z: Math.sin(i) * 0.5 }));
    state.items.at(-1)!.age = days * DAY_MS;
  });
  return state.items;
}
function grew(items: Item[], days: number, turn = 1, last: string[] = []): Grown {
  const looking = whatGrew(items, days * DAY_MS, turn, (change, kind) => last.includes(newsOf(kind, change)));
  for (;;) {
    const { done, value } = looking.next();
    if (done) return value;
  }
}
const said = (items: Item[], days: number, turn = 1, last: string[] = []) => sayNews(grew(items, days, turn, last), undefined, items, true);

describe("what the player's own plants did", () => {
  afterEach(() => letAge(false));

  it("counts the fronds of a fern", () => {
    expect(said(planted(["fern", 2]), 1)).toMatch(/^While you were away, the fern unrolled (a new frond|(two|three|four) new fronds)\.$/);
  });

  it("says when a flower opened, once and before anything else", () => {
    const jar = (days: number) => planted(["birch", days], ["poppy", days], ["fern", days]);
    for (let turn = 0; turn < 6; turn++) expect(said(jar(7), 2, turn)).toBe("While you were away, the poppy came into flower.");
    expect(said(jar(9), 1)).not.toMatch("flower");
  });

  it("says what grew taller and what filled out", () => {
    expect(said(planted(["birch", 3]), 2)).toBe("While you were away, the silver birch grew taller.");
    expect(said(planted(["moss", 5]), 3)).toBe("While you were away, the moss filled out.");
  });

  it("does not always speak of the same plant", () => {
    const items = planted(["fern", 3], ["birch", 3], ["moss", 3]);
    expect(new Set(Array.from({ length: 12 }, (_, turn) => said(items, 2, turn))).size).toBe(3);
  });

  it("never says the same twice running", () => {
    const items = planted(["fern", 3], ["moss", 3]);
    for (let turn = 0; turn < 6; turn++) expect(said(items, 1, turn, ["fern unrolled"])).not.toMatch("frond");
    expect(said(planted(["moss", 5]), 3, 1, ["moss fuller"])).toBeUndefined();
  });

  it("does justice to a long absence", () => {
    const young = planted(["fern", 13], ["birch", 13], ["moss", 13], ["rock", 0]);
    expect(said(young, 12)).toMatch(/^Everything grew while you were away\. The .+\.$/);
    expect(said(young, 1) ?? "").not.toMatch("Everything");
    expect(said(planted(["fern", 13], ["birch", 90], ["moss", 90]), 12) ?? "").not.toMatch("Everything");
  });

  it("names what a year brings", () => {
    letAge(true);
    expect(said(planted(["poppy", 90]), 60)).toBe("While you were away, the poppy seeded itself.");
    expect(said(planted(["meadow-daisy", 90]), 60)).toBe("While you were away, the daisies seeded themselves.");
    expect(said(planted(["moss", 40]), 25)).toMatch(/the moss started (a new cushion|(two|three|four|many) new cushions)\.$/);
    expect(said(planted(["fern", 120]), 60)).toMatch("new frond");
    // Without it, nothing changes any more.
    letAge(false);
    expect(said(planted(["poppy", 90]), 60)).toBeUndefined();
  });

  it("says nothing of plants that look as they did", () => {
    expect(said(planted(["fern", 60], ["birch", 60], ["poppy", 60], ["rock", 0]), 20)).toBeUndefined();
    expect(said(planted(["fern", 3]), 0)).toBeUndefined();
    // Trimmed, it was held back all the while.
    const items = planted(["birch", 12]);
    items[0]!.trim = 2 * DAY_MS;
    expect(said(items, 3)).toBeUndefined();
  });
});

describe("names in a sentence", () => {
  it("speaks of one among several", () => {
    const names = (kind: string) => {
      const items = planted([kind, 1], [kind, 1]);
      return nameOf(items[0]!, items);
    };
    expect(["fern", "poppy", "cactus", "meadow-daisy", "moss", "cherry", "saguaro"].map(names)).toEqual([
      "one of the ferns", "one of the poppies", "one of the barrel cacti", "some of the daisies", "some of the moss", "one of the cherry trees", "one of the column cacti",
    ]);
  });

  it("has a plural for every plant", () => {
    expect(["lotus", "cypress", "birch", "willow", "water-lily", "box-ball", "edelweiss", "crocus", "maple"].map(pluralOf)).toEqual([
      "lotuses", "cypresses", "silver birches", "weeping willows", "water lilies", "clipped boxes", "edelweiss", "crocuses", "Japanese maples",
    ]);
    // Neither "grasss" nor "daisieses".
    for (const kind of SPECIES.keys()) expect(pluralOf(kind)).not.toMatch(/sss|iess|eses$/);
  });
});

it("names a find beside a plant", () => {
  const items = planted(["fern", 2], ["grass", 2]);
  const snail = (by: number) => ({ what: "snail", by, plant: null, x: 0, z: 0, seed: 1, born: 0 }) as const;
  const change = { id: items[0]!.id, did: "unrolled", many: 2 } as const;
  expect(sayNews({ change, everything: false }, snail(items[0]!.id), items, true)).toBe("While you were away, the fern unrolled two new fronds and a snail left its shell beside it.");
  expect(sayNews({ everything: false }, snail(items[1]!.id), items, false)).toBe("Meanwhile, a snail left its shell in the grass.");
});
