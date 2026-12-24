import { describe, expect, it } from "vitest";
import { isSafari, mayBeCleared } from "../src/app/copyHint";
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

describe("the word about copies", () => {
  it("is for Safari alone", () => {
    expect(isSafari(SAFARI)).toBe(true);
    for (const agent of Object.values(OTHERS)) expect(isSafari(agent)).toBe(false);
  });

  it("waits for a jar that somebody would miss", () => {
    expect(mayBeCleared(SAFARI, jar(5))).toBe(true);
    expect(mayBeCleared(SAFARI, jar(1))).toBe(false);
    expect(mayBeCleared(SAFARI, jar(5, 0))).toBe(false);
    expect(mayBeCleared(OTHERS.Chrome, jar(5))).toBe(false);
  });
});
