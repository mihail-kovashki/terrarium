import { describe, expect, it, vi } from "vitest";
import { keepOlder, OLDER_KEY, olderCopies } from "../src/app/olderCopies";
import { ASIDE_PREFIX, BEFORE_KEY, openJar, SAVE_KEY } from "../src/app/storage";
import { DAY_MS } from "../src/sim/growth";
import { SAVE_VERSION, serialize } from "../src/sim/save";

const SAVES = import.meta.glob<string>("./saves/*.json", { eager: true, query: "?raw", import: "default" });
const saves = Object.values(SAVES).map((text) => ({ text, version: JSON.parse(text).version as number, seed: JSON.parse(text).seed as number }));
const NOW = Date.UTC(2027, 0, 1);

/** A browser's storage with room for so many letters. */
function storage(entries: Record<string, string> = {}, room = Infinity) {
  const items = new Map(Object.entries(entries));
  const size = () => [...items].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem(key: string, value: string) {
      const before = items.get(key);
      items.set(key, value);
      if (size() <= room) return;
      if (before === undefined) items.delete(key);
      else items.set(key, before);
      throw new DOMException("full", "QuotaExceededError");
    },
    removeItem: (key: string) => void items.delete(key),
    key: (i: number) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
}
const open = (store: ReturnType<typeof storage>, now = NOW) => {
  const jar = openJar(() => store, now, 99);
  jar.save(jar.state);
  return jar;
};
const jarOf = (seed: number, version = 9, size = 0) => JSON.stringify({ version, seed, filling: "x".repeat(size) });

describe("a jar from before an update", () => {
  it.each(saves)("is kept letter by letter from version $version", ({ text, version, seed }) => {
    const store = storage({ [SAVE_KEY]: text });
    const jar = open(store);
    expect(JSON.parse(store.getItem(SAVE_KEY)!).version).toBe(SAVE_VERSION);
    expect(jar.older()).toEqual({ seed, version, at: NOW, text });
    // Later visits change nothing about it.
    expect(open(store, NOW + 30 * DAY_MS).older()?.text).toBe(text);
  });

  it("can be opened again, and the present jar goes to the shelf", () => {
    const store = storage({ [SAVE_KEY]: saves[0]!.text });
    const jar = open(store);
    jar.state.items.length = 0;
    jar.state.landscape = "dry-sands";
    jar.save(jar.state);
    const present = serialize(jar.state);
    expect(jar.open(jar.older()!.text, jar.state, NOW)).toBe("opened");
    expect(JSON.parse(store.getItem(BEFORE_KEY)!)).toEqual([present]);
    expect(open(store).older()?.text).toBe(saves[0]!.text);
  });

  it("is kept for a jar that comes from the shelf as well", () => {
    const old = saves.find(({ version }) => version === 12)!;
    const store = storage({ [BEFORE_KEY]: JSON.stringify([old.text]) });
    const jar = open(store);
    expect(jar.older()).toBeUndefined();
    expect(jar.takeFromShelf(jar.shelf(NOW)[0]!, jar.state, NOW)).toBe("opened");
    expect(open(store).older()?.text).toBe(old.text);
  });

  it("is not kept when there is nothing to change", () => {
    const store = storage();
    open(store);
    open(store);
    expect(store.getItem(OLDER_KEY)).toBeNull();
  });
});

describe("the copies", () => {
  it("are one for each jar, and stay through several updates in a week", () => {
    const store = storage();
    keepOlder(store, jarOf(1, 5), NOW);
    keepOlder(store, jarOf(2, 5), NOW);
    keepOlder(store, jarOf(1, 6), NOW + 2 * DAY_MS);
    expect(olderCopies(store).map(({ seed, version }) => [seed, version])).toEqual([[1, 5], [2, 5]]);
    keepOlder(store, jarOf(1, 7), NOW + 8 * DAY_MS);
    expect(olderCopies(store).map(({ seed, version }) => [seed, version])).toEqual([[2, 5], [1, 7]]);
  });

  it("never take more than their share", () => {
    const store = storage();
    for (let seed = 0; seed < 12; seed++) keepOlder(store, jarOf(seed, 9, 150_000), NOW + seed);
    expect(store.getItem(OLDER_KEY)!.length).toBeLessThan(1_050_000);
    expect(olderCopies(store).map(({ seed }) => seed)).toEqual([6, 7, 8, 9, 10, 11]);
  });

  it("give way to the jar itself when there is no room, the oldest first", () => {
    const old = saves.find(({ version }) => version === 17)!;
    const store = storage({ [SAVE_KEY]: old.text }, 60_000 + old.text.length);
    for (let seed = 1; seed <= 3; seed++) keepOlder(store, jarOf(seed, 9, 15_000), NOW - seed * DAY_MS);
    const jar = openJar(() => store, NOW, 99);
    jar.state.words = "w".repeat(20_000);
    expect(jar.save(jar.state)).toBe(true);
    expect(olderCopies(store).map(({ seed }) => seed)).not.toContain(3);
    expect(openJar(() => store, NOW, 99).state.words).toHaveLength(jar.state.words.length);
  });

  it("don't keep the game from saving where nothing can be kept", () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = storage({ [SAVE_KEY]: saves[0]!.text, [OLDER_KEY]: "not a list" });
    expect(openJar(() => store, NOW, 99).save(openJar(() => store, NOW, 99).state)).toBe(true);
    const full = storage({ [SAVE_KEY]: saves[0]!.text }, saves[0]!.text.length + 20);
    expect(() => openJar(() => full, NOW, 99)).not.toThrow();
    expect(full.getItem(SAVE_KEY)).toBe(saves[0]!.text);
    quiet.mockRestore();
  });
});

describe("a jar that an earlier version of the game could not read", () => {
  it("comes back to the shelf once it can be read", () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { text } = saves.at(-1)!;
    const store = storage({ [ASIDE_PREFIX + 5]: text, [ASIDE_PREFIX + 6]: JSON.stringify({ version: SAVE_VERSION + 1 }) });
    const jar = open(store);
    expect(jar.shelf(NOW)).toHaveLength(1);
    expect(JSON.parse(store.getItem(BEFORE_KEY)!)).toEqual([text]);
    expect(store.getItem(ASIDE_PREFIX + 5)).toBeNull();
    // What still can't be read stays where it is.
    expect(store.getItem(ASIDE_PREFIX + 6)).not.toBeNull();
    expect(open(store).shelf(NOW)).toHaveLength(1);
    quiet.mockRestore();
  });
});
