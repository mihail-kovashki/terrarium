import { expect, it } from "vitest";
import { isWorthReturning } from "../src/app/welcome";
import type { JarState } from "../src/sim/state";

const of = (...kinds: string[]) => kinds.map((kind, id) => ({ id, kind })) as JarState["items"];

it("speaks of growing once a few things stand there and one of them can grow", () => {
  expect(isWorthReturning({ items: of("fern", "moss") })).toBe(false);
  expect(isWorthReturning({ items: of("rock", "rock", "rock") })).toBe(false);
  expect(isWorthReturning({ items: of("fern", "rock", "rock") })).toBe(true);
});
