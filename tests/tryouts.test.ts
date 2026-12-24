import { expect, it } from "vitest";
import { isWhole } from "../src/app/release";
import { readTryouts, TRYOUTS } from "../src/app/tryouts";

function memory() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  };
}

it("keeps experiments off until asked, then remembers them", () => {
  const store = memory();
  expect(readTryouts(() => store, "", false).on("water")).toBe(false);
  expect(readTryouts(() => store, "?try=water,day", false).on("water")).toBe(true);
  expect(readTryouts(() => store, "", false).on("day")).toBe(true);
  expect(readTryouts(() => store, "?try=", false).on("day")).toBe(false);
  expect(readTryouts(() => store, "", false).on("day")).toBe(false);
});

it("applies a switch on the next visit", () => {
  const store = memory();
  const tryouts = readTryouts(() => store, "", false);
  tryouts.set("water", true);
  expect(tryouts.on("water")).toBe(false);
  expect(readTryouts(() => store, "", false).on("water")).toBe(true);
});

it("follows the address when storage is blocked", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  expect(readTryouts(blocked, "?try=water", false).on("water")).toBe(true);
});

it("switches on everything that is ready with `together`, and forgets nothing", () => {
  const store = memory();
  readTryouts(() => store, "?try=film", false);
  readTryouts(() => store, "", false).set("together", true);
  const together = readTryouts(() => store, "", false);
  for (const { name, apart } of TRYOUTS) expect(together.on(name), name).toBe(!apart);
  expect(together.on("unheard-of")).toBe(false);
  together.set("together", false);
  const after = readTryouts(() => store, "", false);
  expect(after.on("film")).toBe(true);
  expect(after.on("water")).toBe(false);
});

it("is the whole game when the plain address opens it, except for what is still apart", () => {
  const whole = readTryouts(memory, "", true);
  for (const { name, apart } of TRYOUTS) expect(whole.on(name), name).toBe(!apart);
  const apart = TRYOUTS.filter((one) => one.apart).map(({ name }) => name);
  const asked = readTryouts(memory, `?try=${apart.join()}`, true);
  for (const { name } of TRYOUTS) expect(asked.on(name), name).toBe(true);
  // An empty choice once meant the game without its experiments.
  expect(readTryouts(memory, "?try=", true).on("bench")).toBe(true);
});

it("shows either game when the address asks for it", () => {
  for (const plain of [true, false]) {
    expect(isWhole("", plain)).toBe(plain);
    expect(isWhole("?game=whole", plain)).toBe(true);
    expect(isWhole("?game=before&try=water", plain)).toBe(false);
  }
});
