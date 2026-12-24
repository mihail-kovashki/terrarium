import { describe, expect, it } from "vitest";
import { hourAt, passesFor, shownOf } from "../src/app/passing";
import { sayFind, sayTiding, whenWords } from "../src/app/tidingWords";
import { climateOf } from "../src/app/extras/life";
import { LANDSCAPES, newJar } from "../src/landscape";
import { DAY_MS } from "../src/sim/growth";
import { isPlant, nextItem, placeItem, type Item } from "../src/sim/items";
import type { SeasonName } from "../src/sim/season";
import { layOutItems } from "../src/sim/surface";
import { tidings, type Tiding } from "../src/sim/tidings";

type Placed = [kind: string, days: number, x: number, z: number, model?: string, turn?: number];
function jar(...things: Placed[]) {
  const state = newJar("forest", 3, 0);
  for (const [kind, days, x, z, model, turn = 0] of things) {
    placeItem(state, { ...nextItem(state, kind, { x, z, turn, scale: 1 }, model ? [model] : []), age: isPlant(kind) ? days * DAY_MS : 0 });
  }
  return state;
}
function told(state: ReturnType<typeof jar>, days: number, season: SeasonName = "summer", last: (did: Tiding, kind: string) => boolean = () => false): Tiding[] {
  const work = tidings(state.items, layOutItems(state.soil, state.items).ground, days * DAY_MS, 1, season, last);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value.map(({ tiding }) => tiding);
  }
}
const kindsOf = (all: Tiding[]) => all.map(({ did }) => did);
const STONE = "rock-river-round";

describe("what happened while nobody looked", () => {
  it("knows when a vine reached the stone beside it", () => {
    // Its runners set off in a few directions only.
    const jars = Array.from({ length: 6 }, (_, i) => jar(["rock", 0, 0, 0, STONE], ["vine", 9, 0.55, 0, undefined, i]));
    const reaches = (state: (typeof jars)[number]) => told(state, 9).find(({ did }) => did === "reached");
    const state = jars.find(reaches)!;
    const reached = reaches(state)!;
    expect(reached).toMatchObject({ id: 2, other: 1 });
    // A moment before it had not, so of a shorter absence there is nothing to tell.
    expect(kindsOf(told(state, reached.ago! / DAY_MS - 0.1))).not.toContain("reached");
    expect(kindsOf(told(state, reached.ago! / DAY_MS + 0.1))).toContain("reached");
    expect(kindsOf(told(jar(["rock", 0, -0.6, 0, STONE], ["vine", 9, 0.6, 0]), 9))).not.toContain("reached");
  });

  it("knows when moss grew together, and only once for the two", () => {
    const all = Array.from({ length: 5 }, (_, i) => told(jar(["moss", 12, 0, 0], ["moss", 12, 0.24 + i * 0.14, 0]), 12).filter(({ did }) => did === "met").length);
    expect(Math.max(...all)).toBe(1);
    expect(all.at(-1)).toBe(0);
  });

  it("knows when a plant outgrew the stone beside it", () => {
    const outgrew = told(jar(["rock", 0, 0, 0, STONE], ["fern", 10, 0.4, 0]), 10).find(({ did }) => did === "outgrew");
    expect(outgrew).toMatchObject({ id: 2, other: 1 });
  });

  it("puts a flower first, but not in winter", () => {
    const state = jar(["poppy", 8, 0, 0], ["fern", 8, 0.5, 0]);
    expect(told(state, 6)[0]!.did).toBe("flowered");
    expect(kindsOf(told(state, 6, "winter"))).not.toContain("flowered");
    expect(told(state, 6, "summer", ({ did }) => did === "flowered")[0]!.did).not.toBe("flowered");
  });

  it("speaks of growing only when it can be seen, and says nothing of what has not changed", () => {
    const [grew] = told(jar(["birch", 4, 0, 0]), 4);
    expect(grew!.did).toBe("taller");
    expect(grew!.many).toBeGreaterThan(1.4);
    expect(told(jar(["birch", 9, 0, 0]), 0.3)).toEqual([]);
    expect(told(jar(["birch", 90, 0, 0], ["rock", 0, 0.5, 0, STONE]), 2)).toEqual([]);
  });
});

describe("the days that pass", () => {
  it("never goes from day to night and back in less than two seconds", () => {
    for (let days = 0.2; days < 70; days += 0.13) {
      const shown = shownOf(days * DAY_MS) / DAY_MS;
      // A fifth of the way is spent setting off and arriving, and in between it is a little quicker.
      expect((passesFor(days * DAY_MS) * 0.8) / shown).toBeGreaterThan(2);
      expect((days - shown) % 1).toBeCloseTo(Math.round((days - shown) % 1));
      expect(passesFor(days * DAY_MS)).toBeLessThan(10.5);
    }
  });
});

describe("the hour while they pass", () => {
  it("starts when the player left and ends now, and never goes back", () => {
    for (const days of [0.2, 0.9, 2, 9.4]) {
      expect(hourAt(18.6, days * DAY_MS, 0)).toBeCloseTo(18.6);
      expect(hourAt(18.6, days * DAY_MS, 1)).toBeCloseTo((18.6 + days * 24) % 24);
      for (let part = 0.01; part <= 1; part += 0.01) {
        const step = (hourAt(18.6, days * DAY_MS, part) - hourAt(18.6, days * DAY_MS, part - 0.01) + 24) % 24;
        expect(step).toBeLessThan(4);
      }
    }
  });
});

describe("the sentence", () => {
  const now = new Date(2026, 11, 26, 18, 40);
  const items = jar(["vine", 3, 0, 0], ["rock", 0, 0.5, 0, STONE], ["fern", 3, 0, 0.5], ["ornament", 0, -0.5, 0, "ornament-cottage-thatched"], ["poppy", 3, 0, -0.5]).items as Item[];
  const say = (tiding: Tiding) => sayTiding(tiding, items, now);
  const hours = (count: number) => (count * DAY_MS) / 24;

  it("says when it was, as somebody would", () => {
    const when = (day: number, hour: number) => whenWords(new Date(2026, 11, day, hour), now);
    expect([when(26, 8), when(26, 3), when(25, 23), when(25, 15), when(25, 2), when(22, 20), when(19, 9), when(18, 9), when(9, 9), when(12, 9)]).toEqual([
      "This morning", "Last night", "Last night", "Yesterday afternoon", "On Thursday night", "On Tuesday evening", "A week ago", "Over a week ago", "In early December", "In the middle of December",
    ]);
    expect(whenWords(new Date(2026, 11, 26, 23), new Date(2026, 11, 27, 1))).toBe("Tonight");
  });

  it("names what the player put there", () => {
    expect(say({ id: 1, did: "reached", other: 2, ago: hours(24) })).toBe("Yesterday evening, the vine reached the stone.");
    expect(say({ id: 3, did: "outgrew", other: 4, ago: hours(10) })).toBe("This morning, the fern grew taller than the tiny cottage.");
    expect(say({ id: 3, did: "unrolled", many: 1, ago: hours(3) })).toBe("This afternoon, the fern unrolled a new frond.");
    expect(say({ id: 3, did: "unrolled", many: 3, ago: hours(3) })).toBe("While you were away, the fern unrolled three new fronds.");
    expect(say({ id: 3, did: "taller", many: 1.5 })).toBe("While you were away, the fern shot up.");
    expect(say({ id: 3, did: "taller", many: 2.2 })).toBe("While you were away, the fern more than doubled in height.");
    expect(say({ id: 1, did: "wider", many: 1.5 })).toBe("While you were away, the vine crept a good way further.");
  });

  it("lets a flower open in the morning", () => {
    expect(say({ id: 5, did: "flowered", ago: hours(17) })).toBe("This morning, the poppy came into flower.");
    expect(say({ id: 5, did: "flowered", ago: hours(28) })).toBe("Yesterday afternoon, the poppy came into flower.");
  });

  it("says in which night something came by itself", () => {
    expect(sayFind({ what: "mushrooms", by: 2, plant: "toadstool", x: 0, z: 0, seed: 1, born: 0 }, items, hours(40), now)).toBe("On Thursday night, mushrooms came up beside a stone.");
  });
});

describe("what fits a landscape", () => {
  it("lets only crocuses come through where snow always lies", () => {
    const snowy = [...LANDSCAPES.values()].filter(({ seasons, ground }) => !seasons && ground.sound === "snow");
    expect(snowy.length).toBeGreaterThan(0);
    for (const landscape of snowy) {
      const { shoot, mushrooms, acorn, flowers } = climateOf(landscape);
      expect([shoot, mushrooms, acorn, flowers], landscape.label).toEqual([undefined, undefined, undefined, ["crocus"]]);
    }
  });
});
