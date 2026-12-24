import { describe, expect, it, vi } from "vitest";
import { ASIDE_PREFIX, openJar, SAVE_KEY, type Store } from "../src/app/storage";
import { deserialize, SAVE_VERSION, serialize } from "../src/sim/save";
import { FIRST_LANDSCAPE, newJar } from "../src/landscape";
import { createJar } from "../src/sim/state";

function memoryStore(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const store: Store = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
  return { items, store };
}

const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});

describe("save format", () => {
  it("gives back the state it was given", () => {
    const state = createJar(1234, 0);
    state.view = { azimuth: -2.123456789012345, polar: 0.1 + 0.2, distance: 5, at: { x: 0.3, y: 0.1 + 0.6, z: -0.2 } };
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
  });

  it("looks at the middle of a jar from before that could be chosen", () => {
    const state = createJar(5, 0);
    const { at, ...view } = state.view;
    const old = JSON.stringify({ ...JSON.parse(serialize(state)), version: 8, view });
    expect(at).toEqual({ x: 0, y: 1.15, z: 0 });
    expect(deserialize(old, 0)).toEqual({ ok: true, state });
  });

  it("carries its version", () => {
    expect(JSON.parse(serialize(createJar(1, 0))).version).toBe(SAVE_VERSION);
  });

  it.each([
    ["broken JSON", "{oops"],
    ["not an object", "[]"],
    ["no version", "{}"],
    ["a missing field", `{"version":${SAVE_VERSION}}`],
    ["a newer version", `{"version":${SAVE_VERSION + 1}}`],
  ])("refuses %s without throwing", (_, text) => {
    expect(deserialize(text, 0).ok).toBe(false);
  });
});

describe("opening the jar", () => {
  it("starts fresh when nothing is saved", () => {
    const { store } = memoryStore();
    expect(openJar(() => store, 0, 7).state).toEqual(newJar(FIRST_LANDSCAPE, 7, 0));
  });

  it("opens what was saved", () => {
    const { store } = memoryStore();
    const first = openJar(() => store, 0, 7);
    first.state.view.distance = 4.5;
    first.save(first.state);
    expect(openJar(() => store, 1, 8).state).toEqual(first.state);
  });

  it("keeps an unreadable save aside and starts fresh", () => {
    quiet();
    const { items, store } = memoryStore({ [SAVE_KEY]: "{oops" });
    const jar = openJar(() => store, 99, 7);
    jar.save(jar.state);
    expect(jar.state).toEqual(newJar(FIRST_LANDSCAPE, 7, 99));
    expect(items.get(ASIDE_PREFIX + 99)).toBe("{oops");
    expect(jar.unread).toBe("broken");
    expect(deserialize(items.get(SAVE_KEY)!, 0).ok).toBe(true);
  });

  it("never overwrites an unreadable save it could not keep aside", () => {
    quiet();
    const { items, store } = memoryStore({ [SAVE_KEY]: "{oops" });
    const full: Store = {
      getItem: store.getItem,
      setItem: () => {
        throw new Error("full");
      },
    };
    const jar = openJar(() => full, 99, 7);
    full.setItem = store.setItem;
    jar.save(jar.state);
    expect(items.get(SAVE_KEY)).toBe("{oops");
  });

  it("still opens when storage is blocked", () => {
    quiet();
    const blocked: Store = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(openJar(() => blocked, 0, 7).state).toEqual(newJar(FIRST_LANDSCAPE, 7, 0));
    const denied = () => {
      throw new Error("denied");
    };
    const jar = openJar(denied, 0, 7);
    jar.save(jar.state);
    expect(jar.state).toEqual(newJar(FIRST_LANDSCAPE, 7, 0));
  });
});
