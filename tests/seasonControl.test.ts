import { describe, expect, it } from "vitest";
import { rememberedSeason, rememberSeason } from "../src/app/seasonControl";

const storeOf = (kept = new Map<string, string>()) => () => ({
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
});

describe("the season a jar is seen in", () => {
  it("is remembered for that jar and leaves the others in summer", () => {
    const store = storeOf();
    rememberSeason(store, 7, "winter");
    expect(rememberedSeason(store, 7)).toBe("winter");
    expect(rememberedSeason(store, 8)).toBe("summer");
    rememberSeason(store, 8, "autumn");
    rememberSeason(store, 7, "spring");
    expect([7, 8].map((seed) => rememberedSeason(store, seed))).toEqual(["spring", "autumn"]);
  });

  it("is forgotten for the jars chosen longest ago, so that the list stays short", () => {
    const store = storeOf();
    for (let seed = 0; seed < 100; seed++) rememberSeason(store, seed, "winter");
    expect(rememberedSeason(store, 0)).toBe("summer");
    expect(rememberedSeason(store, 99)).toBe("winter");
  });

  it("is summer when what was kept makes no sense, or nothing can be kept", () => {
    expect(rememberedSeason(storeOf(new Map([["terrarium.seasons", "winter"]])), 1)).toBe("summer");
    expect(rememberedSeason(storeOf(new Map([["terrarium.seasons", '[[1,"monsoon"],3]']])), 1)).toBe("summer");
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(rememberedSeason(blocked, 1)).toBe("summer");
    expect(() => rememberSeason(blocked, 1, "winter")).not.toThrow();
  });
});
