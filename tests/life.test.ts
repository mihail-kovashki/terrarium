import { expect, it } from "vitest";
import { DAY_MS, MATURE_MS } from "../src/sim/growth";
import type { Item } from "../src/sim/items";
import { lifeOf } from "../src/sim/life";

const item = (id: number, kind: string, age: number): Item => ({
  id,
  kind,
  seed: id,
  age,
  trim: null, put: null,
  cut: null, snips: [],
  moss: 0,
  model: null,
  group: null,
  tilt: null,
  lift: 0,
  x: 0,
  z: 0,
  turn: 0,
  scale: 1,
});
const ids = (items: Item[]) => items.map(({ id }) => id);

it("brings plants back in the order they were planted, with rocks there from the start", () => {
  const items = [item(1, "rock", 0), item(2, "fern", 4 * DAY_MS), item(3, "moss", 2 * DAY_MS)];
  const life = lifeOf(items)!;
  expect(ids(life.at(0))).toEqual([1]);
  expect(ids(life.at(0.25))).toEqual([1, 2]);
  expect(life.at(0.75).map(({ age }) => age)).toEqual([0, 3 * DAY_MS, DAY_MS]);
  expect(life.at(1)).toEqual(items);
});

it("leaves out the time in which nothing grew", () => {
  const items = [item(1, "fern", 400 * DAY_MS), item(2, "fern", MATURE_MS)];
  const life = lifeOf(items)!;
  expect(life.at(0.25)[0]!.age).toBeCloseTo(MATURE_MS / 2);
  expect(ids(life.at(0.49))).toEqual([1]);
  expect(life.at(0.75)[1]!.age).toBeCloseTo(MATURE_MS / 2);
});

it("leaves the jar alone, and has nothing to show before anything has grown", () => {
  const items = [item(1, "fern", DAY_MS)];
  const before = JSON.stringify(items);
  lifeOf(items)!.at(0.3);
  expect(JSON.stringify(items)).toBe(before);
  expect(lifeOf([item(1, "rock", 0), item(2, "fern", 0)])).toBeUndefined();
});
