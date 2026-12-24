import { describe, expect, it, vi } from "vitest";
import { FIRST_LANDSCAPE, newJar } from "../src/landscape";
import { movedIn, moveIn } from "../src/moving/moveIn";
import { count, everything, type Kept } from "../src/moving/words";
import { newBonsai, writeBonsai } from "../src/sim/bonsai/keep";
import { nextItem, placeItem } from "../src/sim/items";
import { serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

/** A browser that keeps at most this many letters for an address. */
function browser(kept: Kept, room = Infinity): Storage {
  const items = new Map(Object.entries(kept));
  return {
    get length() {
      return items.size;
    },
    key: (i: number) => [...items.keys()][i] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, text: string) {
      const others = [...items].reduce((sum, [name, value]) => sum + (name === key ? 0 : name.length + value.length), 0);
      if (others + key.length + text.length > room) throw new Error("full");
      items.set(key, text);
    },
    removeItem: (key: string) => void items.delete(key),
    clear: () => items.clear(),
  };
}
const jar = (seed: number, ...places: number[]) => {
  const state = createJar(seed, 0);
  for (const x of places) placeItem(state, nextItem(state, "fern", { x, z: 0 }));
  return serialize(state);
};
const bare = (seed: number) => serialize(newJar(FIRST_LANDSCAPE, seed, 0));
const tree = (seed: number, from?: number, id = seed) => {
  const bonsai = newBonsai(seed, 0);
  return writeBonsai({ ...bonsai, id, deeds: from === undefined ? [] : [{ do: "cut", at: bonsai.age, limb: "0", from }] });
};
const move = (here: Kept, coming: Kept) => movedIn(here, coming, 5, () => 999);
const list = (text = "[]") => JSON.parse(text) as unknown[];

const HOME: Kept = {
  "terrarium.save": jar(1, 0),
  "terrarium.before": JSON.stringify([jar(2, 0.1), "from the future", jar(3, 0.2)]),
  "terrarium.unreadable.4": "broken",
  "terrarium.bonsai": tree(7, 0.8),
  "terrarium.bonsai.shelf": JSON.stringify([tree(8), "a tree from the future"]),
  "terrarium.names": JSON.stringify({ 1: "Мъх", 8: "Old elm" }),
  "terrarium.seasons": JSON.stringify([[1, "winter"], [2, "spring"]]),
  "terrarium.muted": "yes",
  "terrarium.something.new": "that this test has never heard of",
};

describe("moving to another address", () => {
  it("brings everything to an empty one, letter for letter", () => {
    const { after, arrived } = move({}, HOME);
    expect(after).toMatchObject(HOME);
    expect(arrived).toEqual({ jars: 4, trees: 2, known: 0 });
  });

  it("opens the same jar where somebody has only had a look, and keeps their choices from before", () => {
    const { after } = move({ "terrarium.save": bare(50), "terrarium.muted": "no" }, HOME);
    expect(after["terrarium.save"]).toBe(HOME["terrarium.save"]);
    expect(after["terrarium.muted"]).toBe("yes");
  });

  it("gives up nothing that is there already", () => {
    const here = { "terrarium.save": jar(50, 0), "terrarium.before": JSON.stringify([jar(2, 0.1)]), "terrarium.bonsai": tree(7, 0.5), "terrarium.names": JSON.stringify({ 1: "Mine" }), "terrarium.seasons": JSON.stringify([[2, "autumn"]]), "terrarium.muted": "no" };
    const { after, arrived } = move(here, HOME);
    expect(after["terrarium.save"]).toBe(here["terrarium.save"]);
    expect(list(after["terrarium.before"])).toEqual([jar(2, 0.1), "from the future", jar(3, 0.2), jar(1, 0)]);
    expect(after["terrarium.bonsai"]).toBe(here["terrarium.bonsai"]);
    // The one with the same number was cut in another way, so both stay.
    expect(list(after["terrarium.bonsai.shelf"])).toEqual([tree(7, 0.8, 999), tree(8), "a tree from the future"]);
    expect(JSON.parse(after["terrarium.names"]!)).toEqual({ 1: "Mine", 8: "Old elm" });
    expect(list(after["terrarium.seasons"])).toEqual([[2, "autumn"], [1, "winter"]]);
    expect(after["terrarium.muted"]).toBe("no");
    expect(arrived).toEqual({ jars: 3, trees: 2, known: 1 });
  });

  it("brings nothing twice, also when it has changed here since or was given away", () => {
    const { after } = move({}, HOME);
    const later = { ...after, "terrarium.save": jar(1, 0, 0.3), "terrarium.before": "[]", "terrarium.bonsai": tree(7, 0.2) };
    const second = move(later, HOME);
    expect(second.after).toEqual(later);
    expect(second.arrived).toMatchObject({ jars: 0, trees: 0 });
  });

  it("brings what was done at the old address since", () => {
    const { after } = move({}, HOME);
    const second = move(after, { ...HOME, "terrarium.save": jar(1, 0, 0.4) });
    expect(second.arrived).toMatchObject({ jars: 1, trees: 0 });
    expect(list(second.after["terrarium.before"]).at(-1)).toBe(jar(1, 0, 0.4));
  });

  it("puts a list that can't be read aside as it is", () => {
    const { after } = move({ "terrarium.before": "{" }, { "terrarium.before": "[" });
    expect([after["terrarium.unreadable.5"], after["terrarium.unreadable.6"]]).toEqual(["{", "["]);
  });

  it("changes nothing when there is no room for all of it", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const here = { "terrarium.save": jar(50, 0), "terrarium.lastLook": "a picture", "terrarium.before": JSON.stringify([jar(51, 0)]) };
    const all = Object.entries(move(here, HOME).after).reduce((sum, [key, text]) => sum + key.length + text.length, 0);
    for (const room of [all / 2, all * 0.8, all - 20]) {
      const store = browser(here, room);
      expect(moveIn(store, HOME, 5, () => 999)).toBeUndefined();
      expect(everything(store)).toEqual(here);
    }
    // Copies from before an update are not worth stopping for.
    const store = browser(here, all);
    expect(moveIn(store, { ...HOME, "terrarium.older": "[1]" }, 5, () => 999)).toMatchObject({ jars: 4 });
    expect(everything(store)).toEqual(move(here, HOME).after);
  });

  it("says what came in plain words", () => {
    expect([count({ jars: 1, trees: 0 }), count({ jars: 3, trees: 1 }), count({ jars: 0, trees: 2 })]).toEqual(["1 jar", "3 jars and 1 tree", "2 trees"]);
  });

  it("knows every place where something is kept", () => {
    const files = import.meta.glob<string>("../src/**/*.ts", { eager: true, query: "?raw", import: "default" });
    expect(Object.keys(files).length).toBeGreaterThan(100);
    const others = Object.keys(files).filter((file) => /indexedDB|document\.cookie|getDirectory\(/.test(files[file]!));
    // Whatever is kept anywhere but under `terrarium.` in localStorage has to learn to move, in src/moving/words.ts.
    expect(others).toEqual([]);
  });
});
