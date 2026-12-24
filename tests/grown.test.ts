import { describe, expect, it } from "vitest";
import { sayNews } from "../src/app/findWords";
import { whatGrew, type Change } from "../src/sim/grown";
import { DAY_MS, letAge } from "../src/sim/growth";
import type { Item } from "../src/sim/items";
import { SPECIES } from "../src/sim/species";
import { nextItem, placeItem } from "../src/sim/items";
import { newJar } from "../src/landscape";

/** Plants of these ages in days, as they stand now. */
function planted(...plants: [string, number][]): Item[] {
  const state = newJar("forest", 3, 0);
  plants.forEach(([kind, days], i) => {
    placeItem(state, nextItem(state, kind, { x: Math.cos(i) * 0.5, z: Math.sin(i) * 0.5 }));
    state.items.at(-1)!.age = days * DAY_MS;
  });
  return state.items;
}
function grew(items: Item[], days: number, turn: number): Change | undefined {
  const looking = whatGrew(items, days * DAY_MS, turn);
  for (;;) {
    const { done, value } = looking.next();
    if (done) return value;
  }
}
const said = (items: Item[], days: number, turn = 1) => {
  const change = grew(items, days, turn);
  return change && sayNews(change, [], items, true);
};

describe("what the player's own plants did", () => {
  it("counts the fronds of a fern", () => {
    expect(said(planted(["fern", 2]), 1)).toMatch(/^While you were away, the fern unrolled (a new frond|(two|three|four) new fronds)\.$/);
  });

  it("says when a flower opened, once and before anything else", () => {
    const jar = (days: number) => planted(["birch", days], ["poppy", days], ["fern", days]);
    for (let turn = 0; turn < 6; turn++) expect(said(jar(7), 2, turn)).toBe("While you were away, the poppy came into flower.");
    expect(said(jar(9), 1)).not.toMatch("flower");
  });

  it("says what grew taller and what filled out", () => {
    expect(said(planted(["birch", 3]), 2)).toBe("While you were away, the birch grew taller.".replace("birch", SPECIES.get("birch")!.label.toLowerCase()));
    expect(said(planted(["moss", 5]), 3)).toBe("While you were away, the moss filled out.");
  });

  it("does not always speak of the same plant", () => {
    const items = planted(["fern", 3], ["birch", 3], ["moss", 3]);
    expect(new Set(Array.from({ length: 12 }, (_, turn) => said(items, 2, turn))).size).toBe(3);
  });

  it("says nothing of plants that look as they did", () => {
    const grown = planted(["fern", 60], ["birch", 60], ["poppy", 60], ["rock", 0]);
    expect(said(grown, 20)).toBeUndefined();
    expect(said(planted(["fern", 3]), 0)).toBeUndefined();
    // Trimmed, it was held back all the while.
    const items = planted(["birch", 12]);
    items[0]!.trim = 2 * DAY_MS;
    expect(said(items, 3)).toBeUndefined();
  });

  it("goes on when plants grow old", () => {
    letAge(true);
    expect(() => grew(planted(["birch", 200], ["fern", 200]), 150, 1)).not.toThrow();
    letAge(false);
  });
});

it("names a find beside a plant", () => {
  const items = planted(["fern", 2]);
  const snail = { what: "snail", by: items[0]!.id, plant: null, x: 0, z: 0, seed: 1, born: 0 } as const;
  expect(sayNews({ id: items[0]!.id, did: "unrolled", fronds: 2 }, [snail], items, true)).toBe("While you were away, the fern unrolled two new fronds and a snail left its shell beside it.");
});
