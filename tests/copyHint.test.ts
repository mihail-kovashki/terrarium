import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copySaved, copyWords, isSafari, isTimeForCopy, readMemory, type Memory } from "../src/app/copyHint";
import { DAY_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { createJar } from "../src/sim/state";

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const SAFARI = `${MAC} Version/18.3 Safari/605.1.15`;
const OTHERS = {
  Chrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  Edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
  Firefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0",
  "Android's own": "Mozilla/5.0 (Linux; U; Android 4.4) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Mobile Safari/534.30",
};

const jar = (days: number, things = 1) => {
  const state = createJar(1, 0);
  for (let i = 0; i < things; i++) placeItem(state, nextItem(state, "fern"));
  return { ...state, age: days * DAY_MS };
};
const NOW = 1000 * DAY_MS;
const ago = (days: number) => NOW - days * DAY_MS;

it("knows Safari from the others", () => {
  expect(isSafari(SAFARI)).toBe(true);
  for (const agent of Object.values(OTHERS)) expect(isSafari(agent)).toBe(false);
});

describe("the word about copies", () => {
  const lone = { several: false, state: jar(20), safari: false };
  const long: Memory = { since: ago(100), times: 0 };
  const time = (memory: Partial<Memory>, jars = {}) => isTimeForCopy(NOW, { ...long, ...memory }, { ...lone, ...jars });

  it("is for whoever has something to lose", () => {
    expect(time({})).toBe(true);
    expect(time({}, { state: jar(13) })).toBe(false);
    expect(time({}, { state: jar(20, 0) })).toBe(false);
    expect(time({}, { state: jar(1, 0), several: true })).toBe(true);
    expect(time({}, { state: jar(4), safari: true })).toBe(true);
    expect(time({}, { state: jar(4, 0), safari: true })).toBe(false);
  });

  it("is never said in the first days, whatever the jars", () => {
    expect(time({ since: ago(2.9) }, { several: true, safari: true })).toBe(false);
    expect(time({ since: ago(3) }, { several: true })).toBe(true);
  });

  it("comes more and more seldom when it is passed over", () => {
    expect(time({ times: 1, asked: ago(13) })).toBe(false);
    expect(time({ times: 1, asked: ago(14) })).toBe(true);
    expect(time({ times: 2, asked: ago(27) })).toBe(false);
    expect(time({ times: 2, asked: ago(28) })).toBe(true);
    expect(time({ times: 50, asked: ago(111) })).toBe(false);
    expect(time({ times: 50, asked: ago(112) })).toBe(true);
  });

  it("leaves whoever has just saved a copy alone", () => {
    expect(time({ saved: ago(29) })).toBe(false);
    expect(time({ saved: ago(30) })).toBe(true);
  });

  it("speaks of one jar or of all", () => {
    expect(copyWords(false, false)).toBe("Your jar lives only in this browser. A copy of your own keeps it safe, and opens on any computer.");
    expect(copyWords(true, true)).toBe("Safari clears what a page has kept when you stay away for a week or more. One file with all of them keeps them safe, and opens on any computer.");
  });
});

describe("what is remembered about copies", () => {
  let items: Map<string, string>;
  beforeEach(() => {
    items = new Map();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value) } });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it("begins with the first visit", () => {
    expect(readMemory(NOW)).toEqual({ since: NOW, times: 0 });
    expect(readMemory(NOW + DAY_MS)).toEqual({ since: NOW, times: 0 });
  });

  it("counts a copy", () => {
    items.set("terrarium.copies", JSON.stringify({ since: ago(50), asked: ago(1), times: 3 }));
    copySaved(NOW);
    expect(readMemory(NOW)).toEqual({ since: ago(50), asked: ago(1), times: 0, saved: NOW });
  });

  it("knows whom an earlier version has told", () => {
    items.set("terrarium.toldAboutCopies", "yes");
    expect(readMemory(NOW)).toEqual({ since: NOW, asked: NOW, times: 1 });
  });

  it("gets over a wrong clock and broken text", () => {
    items.set("terrarium.copies", JSON.stringify({ since: NOW * 2, asked: NOW * 2, times: "x" }));
    expect(readMemory(NOW)).toEqual({ since: NOW, asked: NOW, times: 1 });
    items.set("terrarium.copies", "broken");
    expect(readMemory(NOW)).toEqual({ since: NOW, times: 0 });
  });
});
