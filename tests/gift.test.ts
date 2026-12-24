import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nameOfJar, renameJar } from "../src/app/names";
import { OLDER_KEY } from "../src/app/olderCopies";
import { BEFORE_KEY, openJar, SAVE_KEY } from "../src/app/storage";
import { isWhole } from "../src/app/release";
import { nextItem, placeItem } from "../src/sim/items";
import type { Gift } from "../src/sim/parcel";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

// The table and its cloth need a page and a graphics card.
vi.mock("../src/render/wrapping", () => ({ createWrapping: () => undefined }));
vi.mock("../src/app/unwrapping", () => ({ layOnTable: () => ({}) }));
const { linkFor, openGift } = await import("../src/app/gift");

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
const gift = (): Gift => ({ state: { ...jarWith(7, 3), hands: [{ mark: 5, name: "MiKo", words: "For your windowsill." }] }, name: "Under the old wall", sent: 0 });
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
    expect(arrival.accept()).toBe("new, with others");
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
    expect(arrive().accept()).toBe("new");
    const read = deserialize(here.getItem(SAVE_KEY)!, 0);
    expect(read.ok && read.state.hands).toEqual([{ mark: 5, name: "MiKo", words: "For your windowsill." }]);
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
    const second = arrive(linkFor({ ...gift(), state: { ...jarWith(8, 1), hands: [{ mark: 6, name: "", words: "" }] } }, false, PAGE)!);
    here.setItem.mockImplementation(() => { throw new Error("full"); });
    expect(second.accept()).toBe("not kept");
    expect(here.getItem(SAVE_KEY)).toBe(before);
    quiet.mockRestore();
  });

  it("goes on saying that it isn't kept, and touches nothing that is, whatever is done in it", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    here.setItem(SAVE_KEY, serialize(jarWith(1, 2)));
    const arrival = arrive();
    const page = openJar(() => arrival.store, 0, 5);
    page.save(page.state);
    const write = here.setItem.getMockImplementation()!;
    here.setItem.mockImplementation((key, value) => {
      if (value.length > (here.getItem(key) ?? "").length) throw new Error("full");
      write(key, value);
    });
    expect(arrival.accept()).toBe("not kept");
    // Copies from before an update give way to a jar that needs room, but not to one that can't be kept anyway.
    write(OLDER_KEY, JSON.stringify([{ seed: 1, version: 1, at: 0, text: serialize(jarWith(1, 2)) }]));
    const there = [SAVE_KEY, BEFORE_KEY, OLDER_KEY].map(here.getItem);
    placeItem(page.state, nextItem(page.state, "fern", { x: 0, z: 0.4 }));
    expect(page.save(page.state)).toBe(false);
    expect(page.keepAside(page.state, 0)).toBe("not kept");
    expect(page.open(serialize(jarWith(3, 1)), page.state, 0)).toBe("not kept");
    // Also when there is room again, because another jar has this place.
    here.setItem.mockImplementation(write);
    expect(page.save(page.state)).toBe(false);
    expect([SAVE_KEY, BEFORE_KEY, OLDER_KEY].map(here.getItem)).toEqual(there);
    vi.restoreAllMocks();
  });

  it("says why it can't be opened", () => {
    const link = linkFor(gift(), false, PAGE)!;
    expect(() => arrive(link.slice(0, -20))).toThrow("cut");
    expect(() => arrive(link.replace("#jar=c", "#jar=d"))).toThrow("newer");
  });
});

it("opens a jar from the whole game in the whole game, and takes nothing else of the address along", () => {
  const location = { origin: "https://example.com", pathname: "/play/", search: "?game=whole&try=gift&fps", hash: "" };
  vi.stubGlobal("window", { localStorage: here, location });
  const [address] = linkFor(gift(), true)!.split("#jar=");
  // Once the plain address is the whole game, it needs no word about that.
  expect(address).toBe(`https://example.com/play/${isWhole("") ? "" : "?game=whole"}`);
  expect(linkFor(gift(), false)).toMatch(/^https:\/\/example\.com\/play\/#jar=c[\w-]+$/);
});
