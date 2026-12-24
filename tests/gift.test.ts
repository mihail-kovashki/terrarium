import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nameOfJar, renameJar } from "../src/app/names";
import { BEFORE_KEY, openJar, SAVE_KEY } from "../src/app/storage";
import { isWhole } from "../src/app/release";
import { nextItem, placeItem } from "../src/sim/items";
import type { Gift } from "../src/sim/parcel";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

// The table and its cloth need a page and a graphics card.
vi.mock("../src/render/wrapping", () => ({ createWrapping: () => undefined }));
vi.mock("../src/app/unwrapping", () => ({ layOnTable: () => ({}) }));
const { lineOf, linkFor, openGift } = await import("../src/app/gift");

const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: vi.fn((key: string, value: string) => void items.set(key, value)) };
};
let here: ReturnType<typeof storage>;
beforeEach(() => {
  here = storage();
  vi.stubGlobal("window", { localStorage: here });
});
afterEach(() => void vi.unstubAllGlobals());

const jarWith = (seed: number, things: number) => {
  const state = createJar(seed, 0);
  for (let i = 0; i < things; i++) placeItem(state, nextItem(state, "fern", { x: i * 0.2, z: 0 }));
  return state;
};
const gift = (): Gift => ({ state: jarWith(7, 3), name: "Under the old wall", from: "MiKo", words: "For your windowsill." });
const PAGE = "https://example.com/";
const kept = vi.fn();
const arrive = (link = linkFor(gift(), false, PAGE)!) => {
  const arrival = openGift(link.slice(`${PAGE}#jar=`.length), { kept });
  if (typeof arrival === "string") throw new Error(arrival);
  return arrival;
};
const itemsIn = (text: string | null) => {
  const read = deserialize(text ?? "", 0);
  return read.ok ? read.state.items.length : undefined;
};

describe("a gift on the table", () => {
  it("changes nothing in this browser while it is wrapped", () => {
    here.setItem(SAVE_KEY, serialize(jarWith(1, 2)));
    here.setItem.mockClear();
    const arrival = arrive();
    const page = openJar(() => arrival.store, 0, 5);
    expect(page.state.items).toHaveLength(3);
    expect(page.save(page.state)).toBe(true);
    expect(here.setItem).not.toHaveBeenCalled();
  });

  it("takes its place when it is opened, with the jar that was here on the shelf", () => {
    here.setItem(SAVE_KEY, serialize(jarWith(1, 2)));
    const arrival = arrive();
    const page = openJar(() => arrival.store, 0, 5);
    page.save(page.state);
    expect(arrival.accept()).toBe("kept beside others");
    expect(itemsIn(here.getItem(SAVE_KEY))).toBe(3);
    expect(JSON.parse(here.getItem(BEFORE_KEY)!).map(itemsIn)).toEqual([2]);
    expect(nameOfJar(7)).toBe("Under the old wall");
    expect(kept).toHaveBeenCalled();
    // From here on the page saves as ever.
    placeItem(page.state, nextItem(page.state, "fern", { x: 0, z: 0.4 }));
    expect(page.save(page.state)).toBe(true);
    expect(itemsIn(here.getItem(SAVE_KEY))).toBe(4);
  });

  it("is the first jar of somebody new", () => {
    expect(arrive().accept()).toBe("kept");
    const read = deserialize(here.getItem(SAVE_KEY)!, 0);
    expect(read.ok && read.state.words).toBe("For your windowsill. — MiKo");
  });

  it("says once that the jar goes on growing, so the welcome doesn't say it again", () => {
    const arrival = arrive();
    expect(here.getItem("terrarium.toldAboutGrowing")).toBeNull();
    arrival.accept();
    expect(here.getItem("terrarium.toldAboutGrowing")).toBe("yes");
  });

  it("leaves a jar's own name alone, and says when it can't be kept", () => {
    renameJar(7, "Mine");
    arrive().accept();
    expect(nameOfJar(7)).toBe("Mine");
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const before = here.getItem(SAVE_KEY);
    const second = arrive();
    here.setItem.mockImplementation(() => { throw new Error("full"); });
    expect(second.accept()).toBe("not kept");
    expect(here.getItem(SAVE_KEY)).toBe(before);
    quiet.mockRestore();
  });

  it("says why it can't be opened", () => {
    const link = linkFor(gift(), false, PAGE)!;
    expect(() => arrive(link.slice(0, -20))).toThrow("cut");
    expect(() => arrive(link.replace("#jar=a", "#jar=b"))).toThrow("newer");
  });
});

it("signs a line only when there is a name", () => {
  expect(lineOf({ from: "", words: "Hello" })).toBe("Hello");
  expect(lineOf({ from: "MiKo", words: "" })).toBe("From MiKo");
  expect(lineOf({ from: "", words: "" })).toBe("");
});

it("opens a jar from the whole game in the whole game, and takes nothing else of the address along", () => {
  const location = { origin: "https://example.com", pathname: "/play/", search: "?game=whole&try=gift&fps", hash: "" };
  vi.stubGlobal("window", { localStorage: here, location });
  const [address] = linkFor(gift(), true)!.split("#jar=");
  // Once the plain address is the whole game, it needs no word about that.
  expect(address).toBe(`https://example.com/play/${isWhole("") ? "" : "?game=whole"}`);
  expect(linkFor(gift(), false)).toMatch(/^https:\/\/example\.com\/play\/#jar=a[\w-]+$/);
});
