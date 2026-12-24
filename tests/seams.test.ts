import { afterEach, describe, expect, it, vi } from "vitest";
import { createEdit } from "../src/app/edit";
import { openJar, SAVE_KEY } from "../src/app/storage";
import type { ItemsView } from "../src/render/items";
import { live } from "../src/sim/finds";
import { DAY_MS, grow } from "../src/sim/growth";
import { History, removeItem } from "../src/sim/history";
import { nextItem, placeItem, type Item } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

/** Faults that came about where two parts of the game meet. */
const planted = (count = 3) => {
  const state = createJar(7, 0);
  for (let i = 0; i < count; i++) placeItem(state, { ...nextItem(state, "fern", { x: i * 0.3 - 0.3, z: 0 }), age: 9 * DAY_MS });
  return state;
};
const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
};

afterEach(() => void vi.unstubAllGlobals());

describe("a jar whose view is broken", () => {
  it("still opens, seen from the usual place", () => {
    const state = planted();
    state.view = { ...state.view, azimuth: NaN, polar: Infinity };
    const read = deserialize(serialize(state), 0);
    expect(read.ok && read.state.items).toEqual(state.items);
    expect(read.ok && read.state.view).toEqual(state.soil.vessel.view);
  });
});

describe("a jar that could not be read again", () => {
  it("never takes the place of the last good one", () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = storage();
    const jar = openJar(() => store, 0, 7);
    expect(jar.save(jar.state)).toBe(true);
    const good = store.getItem(SAVE_KEY);
    jar.state.age = NaN;
    expect(jar.save(jar.state)).toBe(false);
    expect(store.getItem(SAVE_KEY)).toBe(good);
    jar.state.age = 5;
    expect(jar.save(jar.state)).toBe(true);
    quiet.mockRestore();
  });
});

describe("what came by itself beside a thing", () => {
  it("is there again when taking the thing out is undone", () => {
    const state = planted();
    grow(state, 3 * DAY_MS);
    live(state, { shoot: 1, snail: 1 }, undefined);
    const finds = state.finds;
    expect(finds.length).toBeGreaterThan(0);
    const undo = [...state.items].map(({ id }) => removeItem(state, id));
    expect(state.items).toEqual([]);
    grow(state, 1000);
    live(state, { shoot: 1, snail: 1 }, undefined, undefined, false);
    undo.reverse().forEach((change) => change.undo(state));
    grow(state, 1000);
    live(state, { shoot: 1, snail: 1 }, undefined, undefined, false);
    expect(state.finds).toEqual(finds);
  });

  it("is forgotten on the next visit when the thing is gone for good", () => {
    const state = planted();
    grow(state, 3 * DAY_MS);
    live(state, { shoot: 1 }, undefined);
    state.items.length = 0;
    grow(state, 1000);
    live(state, { shoot: 1 }, undefined);
    expect(state.finds).toEqual([]);
  });
});

describe("a change to what is chosen", () => {
  it("is a step to undo even when something else is chosen before it ends", () => {
    vi.stubGlobal("window", globalThis);
    const state = planted();
    const history = new History();
    let chosen: Item[] = state.items.slice(0, 2);
    const view = { placeTogether: (_: unknown, places: unknown) => places, placeInJar: (_: unknown, place: unknown) => place } as unknown as ItemsView;
    const edit = createEdit({ state, view, chosen: () => chosen, record: (change, what, items) => history.record(change, `${what} ${items.length}`), changed: () => {}, fetch: async () => {} });
    const before = serialize(state);
    edit.begin("Moved");
    edit.move(0.1, 0.05);
    chosen = [state.items[2]!];
    edit.finish();
    expect(history.labels).toEqual(["Moved 2"]);
    history.undo(state);
    expect(serialize(state)).toBe(before);
  });
});
