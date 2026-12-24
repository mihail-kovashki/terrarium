import { afterEach, describe, expect, it, vi } from "vitest";
import { copyName } from "../src/app/jarMenu";
import { ASIDE_PREFIX, BEFORE_KEY, openJar, SAVE_KEY, type Store } from "../src/app/storage";
import { FIRST_LANDSCAPE, newJar } from "../src/landscape";
import { catchUp, DAY_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { SAVE_VERSION, serialize } from "../src/sim/save";
import { pullSoil } from "../src/sim/soil";
import { createJar, type JarState } from "../src/sim/state";

/** A store that can be told to refuse writes, as a full one does. */
function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const refuse = { when: (_key: string): boolean => false };
  const store: Store = {
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      if (refuse.when(key)) throw new Error("full");
      items.set(key, value);
    },
  };
  /** Every jar here has something done to it, because one without is not kept. */
  const visit = () => {
    const jar = openJar(() => store, 0, 1);
    if (jar.state.items.length === 0) jar.state.water = 0.5;
    return jar;
  };
  return { items, refuse, store, visit };
}

function jarWithFern(seed: number): JarState {
  const state = createJar(seed, 0);
  state.items.push({ id: 1, kind: "fern", seed: 9, age: 5, trim: null, put: null, cut: null, snips: [], moss: 0, model: null, group: null, x: 0.123456789, z: -0.3, turn: 1, scale: 1.1, tilt: null, lift: 0 });
  state.nextId = 2;
  return state;
}

const seedsBefore = (items: Map<string, string>) =>
  (JSON.parse(items.get(BEFORE_KEY) ?? "[]") as string[]).map((text) => JSON.parse(text).seed);

const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
afterEach(() => vi.restoreAllMocks());

describe("opening a copy", () => {
  it("gives back the same arrangement, grown for the time in between", () => {
    const { visit } = memoryStore();
    const copy = jarWithFern(5);
    const jar = visit();
    expect(jar.open(serialize(copy), jar.state, 3 * DAY_MS)).toBe("opened");

    const { state } = visit();
    expect(state).toEqual(copy);
    catchUp(state, 3 * DAY_MS);
    expect(state.items).toEqual([{ ...copy.items[0], age: 5 + 3 * DAY_MS }]);
  });

  it("keeps the jar that was there, with changes not saved yet", () => {
    const { items, visit } = memoryStore();
    const jar = visit();
    jar.save(jar.state);
    expect(jar.hasBefore()).toBe(false);
    jar.state.view.distance = 4.5;
    jar.open(serialize(jarWithFern(5)), jar.state, 0);
    expect(JSON.parse(items.get(BEFORE_KEY)!)).toEqual([serialize(jar.state)]);
    expect(visit().hasBefore()).toBe(true);
  });

  it.each([
    ["not a jar", "a picture"],
    ["not a jar", ""],
    ["not a jar", "null"],
    ["not a jar", `{"version":"99"}`],
    ["not a jar", `{"version":${SAVE_VERSION}}`],
    ["newer", `{"version":${SAVE_VERSION + 1}}`],
  ])("refuses a file that is %s and changes nothing", (reason, text) => {
    const { items, visit } = memoryStore();
    const jar = visit();
    jar.save(jar.state);
    const before = new Map(items);
    expect(jar.open(text, jar.state, 0)).toBe(reason);
    expect(items).toEqual(before);
  });

  it.each([BEFORE_KEY, SAVE_KEY])("changes nothing when %s cannot be written", (key) => {
    quiet();
    const { items, refuse, visit } = memoryStore();
    const jar = visit();
    jar.save(jar.state);
    refuse.when = (written) => written === key;
    expect(jar.open(serialize(jarWithFern(5)), jar.state, 0)).toBe("not kept");
    expect(items.get(SAVE_KEY)).toBe(serialize(jar.state));
    expect(seedsBefore(items)).toEqual([]);

    refuse.when = () => false;
    jar.state.view.distance = 4.5;
    jar.save(jar.state);
    expect(items.get(SAVE_KEY)).toBe(serialize(jar.state));
  });

  it("is not undone by a late save of the old jar", () => {
    const { items, visit } = memoryStore();
    const jar = visit();
    jar.save(jar.state);
    const other = visit();
    const copy = serialize(jarWithFern(5));
    jar.open(copy, jar.state, 0);
    jar.save(jar.state);
    other.save(other.state);
    expect(items.get(SAVE_KEY)).toBe(copy);
  });

  it("keeps the jar another tab saved, not this tab's older one", () => {
    const { items, visit } = memoryStore();
    const old = visit();
    old.save(old.state);
    const other = visit();
    other.state.view.distance = 4.5;
    other.save(other.state);
    old.open(serialize(jarWithFern(5)), old.state, 0);
    expect(JSON.parse(items.get(BEFORE_KEY)!)).toEqual([serialize(other.state)]);
  });

  it("never replaces an unreadable save that is not kept aside", () => {
    quiet();
    const { items, refuse, visit } = memoryStore({ [SAVE_KEY]: "{oops" });
    refuse.when = () => true;
    const jar = visit();
    const copy = serialize(jarWithFern(5));
    refuse.when = (key) => key.startsWith(ASIDE_PREFIX);
    expect(jar.open(copy, jar.state, 7)).toBe("not kept");
    expect(items.get(SAVE_KEY)).toBe("{oops");

    refuse.when = () => false;
    expect(jar.open(copy, jar.state, 7)).toBe("opened");
    expect(items.get(ASIDE_PREFIX + 7)).toBe("{oops");
    expect(items.get(SAVE_KEY)).toBe(copy);
  });
});

describe("going back", () => {
  it("comes round to every jar and loses none", () => {
    const { items, visit } = memoryStore({ [SAVE_KEY]: serialize(jarWithFern(1)) });
    for (const seed of [2, 3]) {
      const jar = visit();
      jar.open(serialize(jarWithFern(seed)), jar.state, 0);
    }
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      const jar = visit();
      expect(jar.goBack(jar.state, 0)).toBe("opened");
      seen.push(visit().state.seed);
      expect([...seedsBefore(items), visit().state.seed].sort()).toEqual([1, 2, 3]);
    }
    expect(seen).toEqual([2, 1, 3, 2]);
  });

  it("changes nothing when the present jar cannot be kept", () => {
    quiet();
    const { items, refuse, visit } = memoryStore();
    const first = visit();
    first.open(serialize(jarWithFern(5)), first.state, 0);
    const before = new Map(items);
    const jar = visit();
    refuse.when = () => true;
    expect(jar.goBack(jar.state, 0)).toBe("not kept");
    expect(items).toEqual(before);
  });
});

describe("saying whether the jar is kept", () => {
  it("follows the storage filling up and emptying again", () => {
    quiet();
    const { refuse, visit } = memoryStore();
    const jar = visit();
    expect(jar.save(jar.state)).toBe(true);
    refuse.when = () => true;
    expect(jar.save(jar.state)).toBe(false);
    refuse.when = () => false;
    expect(jar.save(jar.state)).toBe(true);
  });

  it("says no when storage is blocked", () => {
    quiet();
    const jar = openJar(() => { throw new Error("denied"); }, 0, 1);
    expect(jar.save(jar.state)).toBe(false);
    expect(jar.open(serialize(jarWithFern(5)), jar.state, 0)).toBe("not kept");
    expect(jar.hasBefore()).toBe(false);
  });

  it("says no when an unreadable save could not be kept aside", () => {
    quiet();
    const { refuse, visit } = memoryStore({ [SAVE_KEY]: "{oops" });
    refuse.when = () => true;
    const jar = visit();
    refuse.when = () => false;
    expect(jar.save(jar.state)).toBe(false);
  });
});

it("names a copy after the day", () => {
  expect(copyName(new Date(2026, 0, 5, 23, 59))).toBe("terrarium-2026-01-05.json");
});

describe("a jar nothing was done to", () => {
  const swapFor = (change: (state: JarState) => void) => {
    const { store } = memoryStore();
    const jar = openJar(() => store, 0, 6);
    change(jar.state);
    jar.save(jar.state);
    expect(jar.open(serialize(newJar("dry-sands", 8, 0)), jar.state, 0)).toBe("opened");
    return openJar(() => store, 0, 9).shelf(0).map(({ state }) => state.seed);
  };

  it("is not kept when another takes its place", () => {
    expect(swapFor((state) => void (state.view.distance = 5))).toEqual([]);
  });

  it("is not kept either when it comes from before, with a ground made from its own seed", () => {
    expect(swapFor((state) => void (state.soil = newJar(FIRST_LANDSCAPE, 6, 0, undefined, false, state.seed).soil))).toEqual([]);
  });

  it("is kept once anything was done to it", () => {
    expect(swapFor((state) => void (state.soil = pullSoil(state.soil, 0, 0, 0.1)))).toEqual([6]);
    expect(swapFor((state) => placeItem(state, nextItem(state, "moss")))).toEqual([6]);
  });
});

describe("the shelf of earlier jars", () => {
  it("gives the jar that was picked, also when another window has changed the shelf since", () => {
    const { items, visit } = memoryStore();
    for (const seed of [5, 6, 7]) visit().open(serialize(jarWithFern(seed)), visit().state, 0);
    const pick = (jar: ReturnType<typeof visit>, seed: number) => jar.shelf(0).find(({ state }) => state.seed === seed)!;
    const here = visit();
    const [picked, taken] = [pick(here, 6), pick(here, 5)];
    const other = visit();
    other.takeFromShelf(pick(other, 5), other.state, 0);

    const before = new Map(items);
    expect(here.takeFromShelf(taken, here.state, 0)).toBe("gone");
    expect(items).toEqual(before);
    expect(here.takeFromShelf(picked, here.state, 0)).toBe("opened");
    expect(visit().state.seed).toBe(6);
    expect(seedsBefore(items).sort()).toEqual([1, 5, 7]);
  });

  it("lists them latest first, and leaves out what cannot be read", () => {
    const { items, visit } = memoryStore();
    for (const seed of [5, 6, 7]) visit().open(serialize(jarWithFern(seed)), visit().state, 0);
    items.set(BEFORE_KEY, JSON.stringify([...JSON.parse(items.get(BEFORE_KEY)!), "{oops"]));
    expect(visit().shelf(0).map(({ state }) => state.seed)).toEqual([6, 5, 1]);
  });

  it("swaps the present jar with the one taken down, and going back returns to it", () => {
    const { items, visit } = memoryStore();
    for (const seed of [5, 6, 7]) {
      const jar = visit();
      jar.open(serialize(jarWithFern(seed)), jar.state, 0);
    }
    const jar = visit();
    const wanted = jar.shelf(0).find(({ state }) => state.seed === 5)!;
    expect(jar.takeFromShelf(wanted, jar.state, 0)).toBe("opened");
    expect(visit().state.seed).toBe(5);
    expect(seedsBefore(items).sort()).toEqual([1, 6, 7]);
    const next = visit();
    next.goBack(next.state, 0);
    expect(visit().state.seed).toBe(7);
  });
});
