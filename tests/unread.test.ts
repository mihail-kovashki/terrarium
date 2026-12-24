import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ASIDE_PREFIX, openJar, SAVE_KEY, type Store } from "../src/app/storage";
import { findUnread } from "../src/app/unread";
import { newJar } from "../src/landscape";
import { serialize } from "../src/sim/save";

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

const browser = (entries: Record<string, string>) => {
  const items = new Map(Object.entries(entries));
  const store: Store & { full: boolean } = {
    full: false,
    getItem: (key) => items.get(key) ?? null,
    setItem(key, value) {
      if (store.full) throw new Error("full");
      items.set(key, value);
    },
    key: (i) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
    removeItem: (key) => void items.delete(key),
  };
  return { items, store };
};
/** Odd in more than one way, to see that not a letter of it changes. */
const BROKEN = ' {"version":3, "items":"\u00fcber 🌱" }\n';
/** Opens the page and saves, like every visit. */
const visit = (store: Store, now: number) => {
  const jar = openJar(() => store, now, 7);
  jar.save(jar.state);
  return { jar, unread: findUnread(() => store, now) };
};

it("speaks of an unreadable jar on every visit until it was dealt with, and keeps it even then", () => {
  const { items, store } = browser({ [SAVE_KEY]: BROKEN });
  for (const now of [100, 200, 300]) expect(visit(store, now).unread).toMatchObject({ text: BROKEN, newer: false, since: 100 });
  visit(store, 400).unread!.dealtWith();
  expect(visit(store, 500).unread).toBeUndefined();
  expect(items.get(ASIDE_PREFIX + 100)).toBe(BROKEN);
});

it("goes on to the next one when there are several", () => {
  const { store } = browser({ [ASIDE_PREFIX + 5]: BROKEN, [ASIDE_PREFIX + 90]: "{oops" });
  const first = findUnread(() => store, 100)!;
  expect(first.text).toBe("{oops");
  first.dealtWith();
  const second = findUnread(() => store, 100)!;
  expect(second.text).toBe(BROKEN);
  second.dealtWith();
  expect(findUnread(() => store, 100)).toBeUndefined();
});

it("finds it in its old place when there was no room to put it aside", () => {
  const { items, store } = browser({ [SAVE_KEY]: BROKEN });
  store.full = true;
  const { jar, unread } = visit(store, 100);
  expect(jar.unread).toBe("broken");
  expect(unread).toMatchObject({ text: BROKEN, since: undefined });
  unread!.dealtWith();
  expect(visit(store, 200).unread).toMatchObject({ text: BROKEN });
  expect(items.get(SAVE_KEY)).toBe(BROKEN);
});

it("knows one from a later version of the game, and has nothing to say about jars that can be read", () => {
  const later = JSON.stringify({ version: 9999 });
  expect(findUnread(() => browser({ [ASIDE_PREFIX + 5]: later }).store, 100)).toMatchObject({ text: later, newer: true });
  const { store } = browser({ [SAVE_KEY]: serialize(newJar("forest", 7, 0)), "terrarium.unreadableKnown": "{oops" });
  expect(visit(store, 100).unread).toBeUndefined();
  expect(findUnread(() => { throw new Error("blocked"); }, 100)).toBeUndefined();
});
