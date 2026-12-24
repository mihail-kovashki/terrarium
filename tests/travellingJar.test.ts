import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pack, unpackBeside } from "../src/app/beside";
import { nameOfJar, renameJar } from "../src/app/names";
import { rememberedSeason, rememberSeason } from "../src/app/seasonControl";
import { openJar } from "../src/app/storage";
import { nextItem, placeItem } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
};
/** Every browser has a storage of its own. */
const browser = () => vi.stubGlobal("window", { localStorage: storage() });
const season = (seed: number) => rememberedSeason(() => window.localStorage, seed);

beforeEach(browser);
afterEach(() => void vi.unstubAllGlobals());

const jar = () => {
  const state = createJar(7, 0);
  placeItem(state, nextItem(state, "fern", { x: 0.1, z: 0.2 }));
  return state;
};
const view = { azimuth: 1, polar: 1, distance: 4, at: { x: 0, y: 0, z: 0 } };

describe("a jar in a file", () => {
  it("brings its name, season and kept views to another browser", () => {
    const state = jar();
    renameJar(7, "Under the old wall");
    rememberSeason(() => window.localStorage, 7, "autumn");
    window.localStorage.setItem("terrarium.views", JSON.stringify({ 7: [view] }));
    const file = pack(serialize(state), 7);
    browser();
    const read = deserialize(file, 0);
    expect(read.ok && serialize(read.state)).toBe(serialize(state));
    unpackBeside(file);
    expect(nameOfJar(7)).toBe("Under the old wall");
    expect(season(7)).toBe("autumn");
    expect(JSON.parse(window.localStorage.getItem("terrarium.views")!)).toEqual({ 7: [view] });
  });

  it("doesn't undo what was changed here since", () => {
    renameJar(7, "Old name");
    const file = pack(serialize(jar()), 7);
    renameJar(7, "New name");
    unpackBeside(file);
    expect(nameOfJar(7)).toBe("New name");
  });

  it("opens without them, or with broken ones", () => {
    const save = JSON.parse(serialize(jar()));
    for (const beside of [undefined, null, 5, { name: 5, season: "monsoon", views: "x", plan: {} }]) unpackBeside(JSON.stringify({ ...save, beside }));
    unpackBeside("not a file");
    expect(nameOfJar(7)).toBe("");
    expect(season(7)).toBe("summer");
    unpackBeside(JSON.stringify({ ...save, beside: { name: "x".repeat(500) } }));
    expect(nameOfJar(7)).toHaveLength(40);
  });
});

describe("a file that can't be opened", () => {
  const save = () => JSON.parse(serialize(jar()));
  const newerItem = save();
  newerItem.items[0].kind = "dragon";
  const brokenItem = save();
  brokenItem.items[0].kind = null;

  it.each([
    ["a later format", JSON.stringify({ ...save(), version: 999 }), "newer"],
    ["a plant from later", JSON.stringify(newerItem), "newer"],
    ["a vessel from later", JSON.stringify({ ...save(), vessel: "teapot" }), "newer"],
    ["a broken plant", JSON.stringify(brokenItem), "not a jar"],
    ["half a file", serialize(jar()).slice(0, 200), "not a jar"],
    ["nothing", "", "not a jar"],
  ])("changes nothing and says why: %s", (_, text, why) => {
    const store = storage();
    const opened = openJar(() => store, 0, 3);
    opened.save(opened.state);
    const before = store.getItem("terrarium.save");
    expect(opened.open(text, opened.state, 0)).toBe(why);
    expect(store.getItem("terrarium.save")).toBe(before);
  });
});
