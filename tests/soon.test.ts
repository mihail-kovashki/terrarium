import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { aheadIn, climateOf } from "../src/app/extras/life";
import { findNewsOf, openedWords } from "../src/app/findWords";
import { landscapeOf, LANDSCAPES, newJar, waterOf } from "../src/landscape";
import { inView, hasFlown, isAhead, live, MOST_UNANNOUNCED, openBuds, OPENS_AFTER, promise, stays, type Climate, type Find } from "../src/sim/finds";
import { DAY_MS, grow } from "../src/sim/growth";
import { isPlant, nextItem, placeItem } from "../src/sim/items";
import { createRandom } from "../src/sim/random";
import { deserialize, serialize } from "../src/sim/save";
import type { SeasonName } from "../src/sim/season";
import { budShape } from "../src/sim/shapes/bud";
import { findShape } from "../src/sim/shapes/found";
import type { JarState } from "../src/sim/state";
import { placeIn } from "../src/sim/terrain";

const HOUR = DAY_MS / 24;
/** Where many kinds of things can come. */
const BUSY: ReadonlySet<string> = new Set(["forest", "wildflower-meadow"]);

/** A landscape with what stands in its picture, planted so many days ago. */
function planted(name: string, seed: number, days = 5): JarState {
  const jar = newJar(name, seed, 0);
  const { first, more } = offers(name);
  const all = [...first, ...more];
  for (const [what, x, z, scale = 1] of landscapeOf(name).sample) {
    const { kind, models } = all.find((offer) => offer.name === what || offer.models.includes(what))!;
    const item = nextItem(jar, kind, { ...placeIn(jar.soil.vessel, x, z), scale }, models.includes(what) ? [what] : models);
    placeItem(jar, { ...item, age: isPlant(kind) ? days * DAY_MS : 0 });
  }
  jar.age = days * DAY_MS;
  return jar;
}

/** Closes the jar and opens it again after a while, as the game does, and returns what had opened. */
function visit(before: JarState, away: number, climate: Climate, season: SeasonName = "summer"): { jar: JarState; opened: Find[]; next: Find | undefined } {
  const read = deserialize(serialize(before), 0);
  if (!read.ok) throw new Error(read.reason);
  const jar = read.state;
  const water = waterOf(landscapeOf(jar.landscape));
  grow(jar, away);
  const opened = openBuds(jar);
  live(jar, climate, water, undefined, true, season, MOST_UNANNOUNCED);
  return { jar, opened, next: promise(jar, aheadIn(climate, landscapeOf(jar.landscape), season), water, season) };
}

const ahead = (jar: JarState) => jar.finds.filter((find) => isAhead(find, jar.age));
const place = ({ what, by, plant, x, z, seed }: Find) => ({ what, by, plant, x: x + 0, z: z + 0, seed });

describe("something on its way", () => {
  it("has happened by the next visit, in every landscape and after any absence", () => {
    const random = createRandom(24);
    let shown = 0;
    let visits = 0;
    for (const [n, landscape] of [...LANDSCAPES.keys()].entries()) {
      const climate = climateOf(landscapeOf(landscape));
      const season = (["spring", "summer", "autumn", "winter"] as const)[n % 4]!;
      let { jar } = visit(planted(landscape, n + 1), HOUR, climate, season);
      for (let i = 0; i < 5; i++) {
        const seen = ahead(jar);
        visits++;
        shown += seen.length;
        expect(seen.length).toBeLessThanOrEqual(1);
        // From four hours to more than a year.
        const away = i === 0 ? DAY_MS : i === 1 ? 9 * DAY_MS : OPENS_AFTER * 2500 ** random();
        // The season may have changed as well.
        const next = visit(jar, away, climate, random() < 0.3 ? "winter" : season);
        expect(next.opened.map(place), `${landscape} after ${away / DAY_MS} days`).toEqual(seen.map(place));
        for (const find of next.opened) {
          expect(next.jar.finds).toContainEqual(find);
          expect(find.born).toBeLessThanOrEqual(next.jar.age);
          expect(find.born).toBeGreaterThan(jar.age);
          // It is not about to go again either.
          expect(stays(find, next.jar.age + 1.5 * DAY_MS)).toBe(true);
        }
        jar = next.jar;
      }
    }
    // On an iceberg, in the ash and on salt there is nothing that could come.
    expect(shown / visits).toBeGreaterThan(0.7);
  });

  it("is there on every evening in a forest or a meadow, and nearly every one in a reef or in the snow", () => {
    for (const [landscape, season] of [["forest", "summer"], ["wildflower-meadow", "summer"], ["forest", "winter"], ["wildflower-meadow", "winter"], ["first-snow", "summer"], ["blue-reef", "summer"], ["kelp-forest", "summer"], ["river-aquarium", "summer"]] as const) {
      const climate = climateOf(landscapeOf(landscape));
      for (const every of [1, 2, 4]) {
        let [shown, visits] = [0, 0];
        for (let seed = 1; seed <= 5; seed++) {
          let jar = planted(landscape, seed);
          for (let day = 0; day < 28; day += every) {
            ({ jar } = visit(jar, every * DAY_MS, climate, season));
            visits++;
            shown += ahead(jar).length;
            expect(jar.finds.length).toBeLessThanOrEqual(9);
          }
        }
        // Where only one kind of thing can come, there is a day without one now and then for whoever comes every day.
        if (every === 1 && !(season === "summer" && BUSY.has(landscape))) expect(shown / visits, `${landscape} in ${season}`).toBeGreaterThan(0.6);
        else expect(shown, `${landscape} in ${season}, every ${every} days`).toBe(visits);
      }
    }
  });

  it("finds room in the jar of the playtest, full as it is", () => {
    const climate = climateOf(landscapeOf("mossy-forest"));
    for (let seed = 1; seed <= 6; seed++) {
      let jar = planted("mossy-forest", seed);
      for (let day = 0; day < 30; day++) {
        ({ jar } = visit(jar, DAY_MS, climate));
        expect(ahead(jar).length, `seed ${seed}, day ${day}`).toBe(1);
      }
    }
  });

  it("still waits when somebody only looks in again after a moment", () => {
    const climate = climateOf(landscapeOf("forest"));
    const { jar, next } = visit(planted("forest", 3), DAY_MS, climate);
    const again = visit(jar, HOUR, climate);
    expect(again.opened).toEqual([]);
    expect(ahead(again.jar)).toEqual([next]);
  });

  it("opens before the eyes of whoever stays", () => {
    const { jar, next } = visit(planted("forest", 3), DAY_MS, climateOf(landscapeOf("forest")));
    const opened: Find[] = [];
    for (let minutes = 0; minutes < 12 * 60; minutes += 10) {
      grow(jar, HOUR / 6);
      opened.push(...openBuds(jar));
      jar.livedTo = jar.age;
    }
    expect(opened).toEqual([next]);
  });

  it("moves nothing the player placed, and goes with what it stood beside", () => {
    const climate = climateOf(landscapeOf("forest"));
    const jar = planted("forest", 3);
    const before = JSON.stringify(jar.items);
    const find = promise(jar, climate, undefined, "summer")!;
    expect(JSON.stringify(jar.items)).toBe(before);
    jar.livedTo = jar.age;
    jar.items = jar.items.filter(({ id }) => id !== find.by);
    expect(visit(jar, DAY_MS, climate).jar.finds.map(place)).not.toContainEqual(place(find));
  });

  it("makes way for another when something was put on it", () => {
    const climate = climateOf(landscapeOf("forest"));
    const jar = planted("forest", 3);
    const first = promise(jar, climate, undefined, "summer")!;
    expect(promise(jar, climate, undefined, "summer")).toBeUndefined();
    jar.age += 60_000;
    const second = promise(jar, climate, undefined, "summer", undefined, (find) => find === first)!;
    expect(ahead(jar)).toEqual([second]);
  });

  it("has a bud to look at that swells and stays small", () => {
    for (const [what, plant] of [["mushrooms", "brown-mushroom"], ["mushrooms", "toadstool"], ["flower", "crocus"], ["shoot", "fern"], ["shoot", "birch"], ["shoot", "coral"], ["shoot", "glowcap"]] as const) {
      const find: Find = { what, plant, by: 1, x: 0, z: 0, seed: 9, born: 0 };
      const top = (part: number) => Math.max(...budShape(find, part).positions.filter((_, i) => i % 3 === 1));
      expect(top(1)).toBeGreaterThan(top(0));
      expect(top(1)).toBeLessThan(0.25);
      expect(budShape(find, 0.5)).toEqual(budShape(find, 0.5));
    }
  });

  it("is a clam in the reef and a mussel elsewhere, that opens wider without moving", () => {
    const find: Find = { what: "clam", plant: null, by: 1, x: 0, z: 0, seed: 9, born: 0 };
    for (const on of ["coral", "rock", undefined] as const) {
      const [shut, open] = [0, 1].map((part) => findShape(find, on, part).positions) as [Float32Array, Float32Array];
      const deep = (positions: Float32Array) => Math.max(...positions.filter((_, i) => i % 3 === 2)) - Math.min(...positions.filter((_, i) => i % 3 === 2));
      expect(deep(open)).toBeGreaterThan(deep(shut));
      expect(open.length).toBe(shut.length);
    }
    expect(findShape(find, "coral", 1)).not.toEqual(findShape(find, "rock", 1));
  });

  it("lets whoever comes back meet the butterfly, however long they were away", () => {
    const jar = planted("wildflower-meadow", 3);
    const [stood] = jar.items;
    for (const [hours, away] of [[8, DAY_MS], [8, 400 * DAY_MS], [1, 2 * HOUR], [8, OPENS_AFTER]] as const) {
      const find: Find = { what: "chrysalis", plant: null, by: stood!.id, x: 0.1, z: 0.1, seed: 9, born: jar.age + hours * HOUR };
      const { opened, jar: later } = visit({ ...jar, livedTo: jar.age, finds: [find] }, away, {});
      expect(opened.map(place)).toEqual([place(find)]);
      expect(opened[0]!.born).toBeGreaterThan(jar.age);
      expect(opened[0]!.born).toBeLessThanOrEqual(later.age);
      expect(hasFlown(opened[0]!, later.age + 4 * HOUR)).toBe(false);
      expect(hasFlown(opened[0]!, later.age + 9 * HOUR)).toBe(true);
      expect(stays(opened[0]!, later.age + 3 * DAY_MS)).toBe(true);
    }
  });

  it("hangs a chrysalis on a twig that stays the same when it opens", () => {
    const find: Find = { what: "chrysalis", plant: null, by: 1, x: 0, z: 0, seed: 9, born: 0 };
    const [ripe, open, empty] = [budShape(find, 1), findShape(find, undefined, 1), findShape(find, undefined, 1, true)].map(({ positions }) => positions) as [Float32Array, Float32Array, Float32Array];
    // The twig comes first in each of them.
    expect(open.slice(0, 600)).toEqual(ripe.slice(0, 600));
    expect(open.slice(0, empty.length)).toEqual(empty);
    expect(open.length).toBeGreaterThan(empty.length);
  });

  it("brings a chrysalis only announced, and in the warm half of the year", () => {
    for (const season of ["spring", "summer", "autumn", "winter"] as const) {
      const buds = new Set<string>();
      for (const name of ["forest", "wildflower-meadow", "blue-reef", "dry-sands"]) {
        const climate = climateOf(landscapeOf(name));
        expect(climate.chrysalis).toBeUndefined();
        for (let seed = 1; seed <= 25; seed++) {
          const find = promise(planted(name, seed), climate, waterOf(landscapeOf(name)), season);
          if (find?.what === "chrysalis") buds.add(name);
        }
      }
      expect([...buds]).toEqual(season === "spring" || season === "summer" ? ["forest", "wildflower-meadow"] : []);
    }
  });

  it("brings a crocus only where snow lies in winter", () => {
    const flowersIn = (landscape: string, season: SeasonName) => aheadIn(climateOf(landscapeOf(landscape)), landscapeOf(landscape), season).inSnow === true;
    expect([flowersIn("forest", "winter"), flowersIn("forest", "summer"), flowersIn("dry-sands", "winter"), flowersIn("pebble-beach", "winter")]).toEqual([true, false, false, false]);
  });

  it("stands where somebody can notice it: in front, near the last thing planted, and not behind another", () => {
    const jar = newJar("forest", 3, 0);
    const put = (kind: string, x: number, z: number) => placeItem(jar, nextItem(jar, kind, { x, z }));
    const at = (x: number, z: number): Find => ({ what: "flower", plant: "crocus", by: 1, x, z, seed: 1, born: 0 });
    put("rock", -0.4, 0.2);
    // Who looks from the front, at azimuth 0, stands on the side where z is large.
    expect(inView(jar, at(0.4, 0.5), 0)).toBeGreaterThan(inView(jar, at(0.4, -0.5), 0));
    expect(inView(jar, at(-0.4, 0), 0)).toBeLessThan(inView(jar, at(0.1, 0), 0));
    put("fern", 0.6, 0.3);
    expect(inView(jar, at(0.5, 0.6), 0)).toBeGreaterThan(inView(jar, at(-0.5, 0.6), 0));
  });

  it("has news in a reef on most days of the first week, even without what comes unannounced", () => {
    const climate = climateOf(landscapeOf("blue-reef"));
    for (let seed = 1; seed <= 4; seed++) {
      let jar = planted("blue-reef", seed);
      const told: string[] = [];
      for (let day = 0; day < 8; day++) {
        const next = visit(jar, DAY_MS, climate);
        jar = next.jar;
        told.push(next.opened.map((find) => findNewsOf(find, jar.items)).find((news) => !told.slice(-4).includes(news)) ?? "");
      }
      expect(told.filter(Boolean).length, told.join()).toBeGreaterThanOrEqual(4);
    }
  });

  it("shows the colour that the flower will have", () => {
    // A crocus is violet, white or yellow, whatever its seed says.
    const tip = (seed: number) => {
      const { positions, colors } = budShape({ what: "flower", plant: "crocus", by: 1, x: 0, z: 0, seed, born: 0 }, 1);
      let top = 1;
      for (let i = 1; i < positions.length; i += 3) if (positions[i]! > positions[top]!) top = i;
      return [colors[top - 1]!, colors[top + 1]!];
    };
    const tips = Array.from({ length: 12 }, (_, seed) => tip(seed));
    expect(tips.some(([red, blue]) => blue! > red! * 1.2)).toBe(true);
    expect(tips.some(([red, blue]) => red! > blue! * 3)).toBe(true);
  });

  it("is told of in plain words", () => {
    const jar = planted("forest", 3);
    const [stone, fern] = [jar.items.find(({ kind }) => kind === "rock")!, jar.items.find(({ kind }) => kind === "fern")!];
    const say = (what: Find["what"], plant: string | null, by: number) => openedWords({ what, plant, by, x: 0, z: 0, seed: 1, born: 0 }, jar.items);
    expect(say("flower", "crocus", stone.id)).toBe("the bud beside the stone has opened into crocuses");
    expect(say("shoot", "fern", fern.id)).toBe("the rolled-up frond beside the fern has opened");
    expect(say("mushrooms", "toadstool", stone.id)).toBe("the toadstools beside the stone have come right up");
    expect(say("shoot", "coral", stone.id)).toBe("the little knob beside the stone is a young branching coral now");
    expect(say("clam", null, stone.id)).toBe("the mussel beside the stone has opened");
    expect(say("chrysalis", null, fern.id)).toBe("the chrysalis beside the fern has opened, and a butterfly is drying its wings");
  });
});
