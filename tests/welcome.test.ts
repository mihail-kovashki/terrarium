import { expect, it } from "vitest";
import { isNewcomer, isWorthReturning } from "../src/app/welcome";
import { FIRST_LANDSCAPE } from "../src/landscape";
import type { JarState } from "../src/sim/state";

const of = (...kinds: string[]) => kinds.map((kind, id) => ({ id, kind })) as JarState["items"];
const nobody = { others: false, begun: false };

it("asks how to begin only where nobody has begun", () => {
  expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, nobody)).toBe(true);
  expect(isNewcomer({ items: of("fern"), landscape: FIRST_LANDSCAPE }, nobody)).toBe(false);
  expect(isNewcomer({ items: [], landscape: "red-canyon" }, nobody)).toBe(false);
  expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, { ...nobody, others: true })).toBe(false);
  expect(isNewcomer({ items: [], landscape: FIRST_LANDSCAPE }, { ...nobody, begun: true })).toBe(false);
});

it("speaks of growing once a few things stand there and one of them can grow", () => {
  expect(isWorthReturning({ items: of("fern", "moss") })).toBe(false);
  expect(isWorthReturning({ items: of("rock", "rock", "rock") })).toBe(false);
  expect(isWorthReturning({ items: of("fern", "rock", "rock") })).toBe(true);
});
