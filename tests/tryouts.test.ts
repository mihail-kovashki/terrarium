import { expect, it } from "vitest";
import { readTryouts } from "../src/app/tryouts";

function memory() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
}

it("keeps experiments off until asked, then remembers them", () => {
  const store = memory();
  expect(readTryouts(() => store, "").on("water")).toBe(false);
  expect(readTryouts(() => store, "?try=water,day").on("water")).toBe(true);
  expect(readTryouts(() => store, "").on("day")).toBe(true);
  expect(readTryouts(() => store, "?try=").on("day")).toBe(false);
  expect(readTryouts(() => store, "").on("day")).toBe(false);
});

it("applies a switch on the next visit", () => {
  const store = memory();
  const tryouts = readTryouts(() => store, "");
  tryouts.set("water", true);
  expect(tryouts.on("water")).toBe(false);
  expect(readTryouts(() => store, "").on("water")).toBe(true);
});

it("follows the address when storage is blocked", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  expect(readTryouts(blocked, "?try=water").on("water")).toBe(true);
});
