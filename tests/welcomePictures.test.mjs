import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FACTS, welcomeFacts } from "../scripts/welcome-facts.mjs";

const AGAIN = "The first landscape, or something that stands in it, is not what the pictures in public/welcome show any more, and somebody new would see it jump. Take them again: npm run pictures -- --welcome";
const modules = import.meta.glob("../src/**/*.ts");

it("shows the first landscape as it is now", async () => {
  const taken = JSON.parse(readFileSync(FACTS, "utf8"));
  const now = await welcomeFacts((path) => modules[`..${path}`]());
  expect(Object.keys(now.things), AGAIN).toEqual(Object.keys(taken.things));
  for (const [name, { reach, ...rest }] of Object.entries(now.things)) {
    const { reach: before, ...others } = taken.things[name];
    expect(rest, `${name}: ${AGAIN}`).toEqual(others);
    // Other computers may round the last digit differently.
    reach?.forEach((value, axis) => expect(Math.abs(value - before[axis]), `${name}: ${AGAIN}`).toBeLessThan(0.002));
  }
  expect({ ...now, things: 0 }, AGAIN).toEqual({ ...taken, things: 0 });
});
