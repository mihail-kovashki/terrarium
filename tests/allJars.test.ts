import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jarsIn, packAll, unpackBeside } from "../src/app/beside";
import { copyName, sayReceived } from "../src/app/jarMenu";
import { nameOfJar, renameJar } from "../src/app/names";
import { BEFORE_KEY, openJar, type Store } from "../src/app/storage";
import { nextItem, placeItem } from "../src/sim/items";
import { serialize } from "../src/sim/save";
import { createJar, type JarState } from "../src/sim/state";

const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
};
const plant = (state: JarState, x: number) => placeItem(state, nextItem(state, "fern", { x, z: 0 }));
const jarWith = (seed: number, ...places: number[]) => {
  const state = createJar(seed, 0);
  for (const x of places) plant(state, x);
  return state;
};
/** Another browser, with these jars in it. The first is open. */
const browser = (...jars: JarState[]) => {
  const store: Store = storage();
  vi.stubGlobal("window", { localStorage: store });
  if (jars[0]) store.setItem("terrarium.save", serialize(jars[0]));
  if (jars.length > 1) store.setItem(BEFORE_KEY, JSON.stringify(jars.slice(1).reverse().map(serialize)));
  return { store, jar: openJar(() => store, 0, 99) };
};
const file = ({ jar }: ReturnType<typeof browser>) => packAll(jar.all(jar.state));
const shelf = ({ jar }: ReturnType<typeof browser>) => jar.shelf(0).map(({ state }) => [state.seed, ...state.items.map(({ x }) => x)]);

beforeEach(() => void browser());
afterEach(() => void vi.unstubAllGlobals());

describe("all jars in one file", () => {
  it("arrive on the shelf of another browser in their order, with their names", () => {
    const here = browser(jarWith(1, 0), jarWith(2, 0.1), jarWith(3, 0.2));
    renameJar(2, "Мъх и камък");
    const text = file(here);
    const there = browser();
    expect(there.jar.receive(jarsIn(text)!, there.jar.state, 0)).toEqual({ came: 3, known: 0, newer: 0, broken: 0 });
    jarsIn(text)!.forEach(unpackBeside);
    expect(shelf(there)).toEqual([[1, 0], [2, 0.1], [3, 0.2]]);
    expect(nameOfJar(2)).toBe("Мъх и камък");
  });

  it("never take the place of a jar that is there, and keep both when they differ", () => {
    const text = file(browser(jarWith(1, 0), jarWith(2, 0.1)));
    const there = browser(jarWith(1, 0, 0.4), jarWith(2, 0.1), jarWith(5, 0.3));
    const open = serialize(there.jar.state);
    expect(there.jar.receive(jarsIn(text)!, there.jar.state, 0)).toEqual({ came: 1, known: 1, newer: 0, broken: 0 });
    expect(serialize(there.jar.state)).toBe(open);
    expect(shelf(there)).toEqual([[1, 0], [2, 0.1], [5, 0.3]]);
    // Opening it once more adds nothing.
    expect(there.jar.receive(jarsIn(text)!, there.jar.state, 0)).toEqual({ came: 0, known: 2, newer: 0, broken: 0 });
  });

  it("come in even when some of them can't be read", () => {
    const jars = jarsIn(file(browser(jarWith(1, 0), jarWith(2, 0.1), jarWith(3, 0.2))))!;
    jars[0] = JSON.stringify({ ...JSON.parse(jars[0]!), version: 999 });
    const there = browser();
    expect(there.jar.receive([...jars, "null", "5"], there.jar.state, 0)).toEqual({ came: 2, known: 0, newer: 1, broken: 2 });
  });

  it("come in all or not at all when there is no room", () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const text = file(browser(jarWith(1, 0), jarWith(2, 0.1)));
    const there = browser(jarWith(5, 0.3), jarWith(6, 0.3));
    const before = there.store.getItem(BEFORE_KEY);
    vi.spyOn(there.store, "setItem").mockImplementation(() => { throw new Error("full"); });
    expect(there.jar.receive(jarsIn(text)!, there.jar.state, 0)).toBeUndefined();
    expect(there.store.getItem(BEFORE_KEY)).toBe(before);
    quiet.mockRestore();
  });

  it("are told apart from a file with one jar", () => {
    expect(jarsIn(serialize(jarWith(1, 0)))).toBeUndefined();
    expect(jarsIn("not a file")).toBeUndefined();
  });
});

it("says what became of them", () => {
  expect(sayReceived({ came: 1, known: 2, newer: 0, broken: 0 })).toBe("1 jar from the file is on your shelf now. 2 jars were here already.");
  expect(sayReceived({ came: 0, known: 0, newer: 1, broken: 1 })).toBe("1 jar comes from a newer version of the game and stayed in the file. 1 jar couldn't be read.");
  expect(sayReceived({ came: 0, known: 0, newer: 0, broken: 0 })).toBe("There is no jar in that file.");
});

it("names a file after its jar, in any script and without what a computer refuses", () => {
  const day = new Date(2026, 0, 5);
  expect(copyName(day, "Under the old wall")).toBe("under-the-old-wall-2026-01-05.json");
  expect(copyName(day, "Мъх / камък?")).toBe("мъх-камък-2026-01-05.json");
  expect(copyName(day, "../..")).toBe("terrarium-2026-01-05.json");
});
