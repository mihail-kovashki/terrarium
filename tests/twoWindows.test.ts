import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave } from "../src/app/autosave";
import { followOtherTabs } from "../src/app/otherTabs";
import { BEFORE_KEY, openJar, SAVE_KEY, type Store } from "../src/app/storage";
import { DAY_MS, grow } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { serialize } from "../src/sim/save";
import type { JarState } from "../src/sim/state";

const storage = () => {
  const items = new Map<string, string>();
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) };
};
const plant = (state: JarState, x: number) => placeItem(state, nextItem(state, "fern", { x, z: 0 }));
const at = (state: JarState) => state.items.map(({ x }) => x);

describe("one jar open in two windows", () => {
  beforeEach(() => void vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => void vi.useRealTimers());

  /** Two windows that opened the same jar a while ago. */
  const both = (store: Store = storage()) => {
    const first = openJar(() => store, Date.now(), 7);
    plant(first.state, 0);
    first.save(first.state);
    const second = openJar(() => store, Date.now(), 8);
    vi.advanceTimersByTime(60_000);
    return { store, first, second };
  };
  const shelf = (jar: ReturnType<typeof openJar>) => jar.shelf(Date.now()).map(({ state }) => at(state));

  it("keeps on the shelf what the other window's save doesn't have", () => {
    const { store, first, second } = both();
    plant(second.state, 0.5);
    plant(first.state, -0.5);
    first.save(first.state);
    expect(second.keepAside(second.state, Date.now())).toBe("kept");
    // Leaving the page asks again.
    expect(second.keepAside(second.state, Date.now())).toBe("nothing");
    expect(shelf(first)).toEqual([[0, 0.5]]);
    expect(at(openJar(() => store, Date.now(), 9).state)).toEqual([0, -0.5]);
  });

  it("keeps nothing when this window only looked on", () => {
    const { first, second } = both();
    plant(first.state, -0.5);
    first.save(first.state);
    grow(second.state, DAY_MS);
    second.state.view = { ...second.state.view, azimuth: 2 };
    expect(second.keepAside(second.state, Date.now())).toBe("nothing");
    expect(shelf(first)).toEqual([]);
  });

  it("keeps nothing when the other window went on from what was saved here", () => {
    const { store, second } = both();
    plant(second.state, 0.5);
    second.save(second.state);
    vi.advanceTimersByTime(5000);
    const later = openJar(() => store, Date.now(), 9);
    plant(later.state, 0.8);
    later.save(later.state);
    expect(second.keepAside(second.state, Date.now())).toBe("nothing");
  });

  it("keeps what was saved here when the other window wrote over it at the same moment", () => {
    const { store, first, second } = both();
    const seen = store.getItem(SAVE_KEY)!;
    plant(second.state, 0.5);
    second.save(second.state);
    const mine = store.getItem(SAVE_KEY)!;
    // The other window has not heard of that save yet.
    store.setItem(SAVE_KEY, seen);
    plant(first.state, -0.5);
    first.save(first.state);
    expect(store.getItem(SAVE_KEY)).not.toBe(mine);
    expect(second.keepAside(second.state, Date.now())).toBe("kept");
    expect(shelf(first)).toEqual([[0, 0.5]]);
  });

  it("keeps the first thing done in a window when the very first jar was opened in two", () => {
    const store = storage();
    const [first, second] = [7, 8].map((seed) => openJar(() => store, Date.now(), seed)) as [ReturnType<typeof openJar>, ReturnType<typeof openJar>];
    vi.advanceTimersByTime(60_000);
    plant(first.state, -0.5);
    first.save(first.state);
    expect(second.keepAside(second.state, Date.now())).toBe("nothing");
    plant(second.state, 0.5);
    expect(second.keepAside(second.state, Date.now())).toBe("kept");
    expect(shelf(first)).toEqual([[0.5]]);
  });

  it("keeps both when another jar is opened before this window has heard of the other's save", () => {
    const { store, first, second } = both();
    plant(second.state, 0.5);
    plant(first.state, -0.5);
    first.save(first.state);
    const another = openJar(storage, Date.now(), 3).state;
    plant(another, 0.9);
    expect(second.open(serialize(another), second.state, Date.now())).toBe("opened");
    expect(at(openJar(() => store, Date.now(), 9).state)).toEqual([0.9]);
    expect(shelf(first)).toEqual([[0, 0.5], [0, -0.5]]);
    // Nothing is left to keep when the page goes.
    expect(second.keepAside(second.state, Date.now())).toBe("nothing");
  });

  it("puts only the other window's jar on the shelf when nothing was done in this one", () => {
    const { first, second } = both();
    plant(first.state, -0.5);
    first.save(first.state);
    const another = openJar(storage, Date.now(), 3).state;
    plant(another, 0.9);
    second.open(serialize(another), second.state, Date.now());
    expect(shelf(first)).toEqual([[0, -0.5]]);
  });

  describe("when a window is left", () => {
    afterEach(() => void vi.unstubAllGlobals());

    /** The second window with what it does on leaving, as `main.ts` puts it together. */
    const leaving = (second: ReturnType<typeof openJar>) => {
      const leave: (() => void)[] = [];
      const target = { addEventListener: (name: string, does: () => void) => void (name === "pagehide" && leave.push(does)), setTimeout, clearTimeout };
      vi.stubGlobal("window", target);
      vi.stubGlobal("document", target);
      const autosave = createAutosave(() => void second.save(second.state));
      followOtherTabs(autosave.stop, (since) => second.keepAside(second.state, since));
      return { changed: autosave.changed, leave: () => leave.forEach((does) => does()) };
    };

    it("keeps the last thing done, also before it has heard of the other's save", () => {
      const { first, second } = both();
      const { changed, leave } = leaving(second);
      plant(second.state, 0.5);
      changed();
      plant(first.state, -0.5);
      first.save(first.state);
      leave();
      expect(shelf(first)).toEqual([[0, 0.5]]);
    });

    it("only saves when there is no other window", () => {
      const { store, second } = both();
      const { changed, leave } = leaving(second);
      plant(second.state, 0.5);
      changed();
      leave();
      expect(at(openJar(() => store, Date.now(), 9).state)).toEqual([0, 0.5]);
      expect(shelf(second)).toEqual([]);
    });
  });

  it("says so when there is no room on the shelf", () => {
    const quiet = vi.spyOn(console, "warn").mockImplementation(() => {});
    const store = storage();
    const full: Store = { getItem: store.getItem, setItem: (key, value) => { if (key === BEFORE_KEY) throw new Error("full"); store.setItem(key, value); } };
    const { first, second } = both(full);
    plant(second.state, 0.5);
    plant(first.state, -0.5);
    first.save(first.state);
    expect(second.keepAside(second.state, Date.now())).toBe("not kept");
    quiet.mockRestore();
  });
});
