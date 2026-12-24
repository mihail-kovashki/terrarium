import { afterEach, expect, it, vi } from "vitest";
import { startsPlanted } from "../src/app/jarMenu";

afterEach(() => vi.unstubAllGlobals());

it("plants only the jar that was chosen to start planted, and only once", () => {
  const kept = new Map([["terrarium.toPlant", "7"]]);
  const sessionStorage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
  vi.stubGlobal("window", { sessionStorage });
  expect(startsPlanted(8)).toBe(false);
  expect(startsPlanted(7)).toBe(true);
  expect(startsPlanted(7)).toBe(false);
});

it("starts empty when the browser remembers nothing", () => {
  vi.stubGlobal("window", {});
  expect(startsPlanted(7)).toBe(false);
});
