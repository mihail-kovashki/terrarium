import { describe, expect, it } from "vitest";
import { ageBetween, catchUp, DAY_MS, grow, growthAt, MATURE_MS } from "../src/sim/growth";
import { History, placedChange, removeItem } from "../src/sim/history";
import { SPECIES } from "../src/sim/species";
import { isPlant, nextItem, placeItem, type ItemKind } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { pullSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const NOW = 1_700_000_000_000;
const KINDS: ItemKind[] = [...SPECIES.keys(), "rock", "wood"];

function fullJar() {
  const state = createJar(21, NOW);
  state.soil = pullSoil(state.soil, 0.3, 0.3, 0.3);
  for (let i = 0; i < 30; i++) {
    const wanted = { x: Math.sin(i * 2.4) * (i / 30), z: Math.cos(i * 2.4) * (i / 30) };
    placeItem(state, nextItem(state, KINDS[i % KINDS.length]!, wanted));
  }
  return state;
}
const withoutAge = (state: ReturnType<typeof fullJar>) =>
  state.items.map(({ age: _, ...rest }) => rest);

/** Closes the page and comes back after a while. */
function comeBack(state: ReturnType<typeof fullJar>, later: number) {
  const loaded = deserialize(serialize(state), NOW + later);
  if (!loaded.ok) throw new Error(loaded.reason);
  catchUp(loaded.state, NOW + later);
  return loaded.state;
}

describe("time away", () => {
  it("shows after a day", () => {
    const state = comeBack(fullJar(), DAY_MS);
    for (const { kind, age } of state.items) expect(age).toBe(isPlant(kind) ? DAY_MS : 0);
    expect(growthAt(state.items[0]!.age)).toBeGreaterThan(0.1);
  });

  it("brings everything to maturity after two weeks", () => {
    const state = comeBack(fullJar(), MATURE_MS);
    for (const { kind, age } of state.items) if (isPlant(kind)) expect(growthAt(age)).toBe(1);
  });

  it("never shrinks a plant when the clock has moved backwards", () => {
    const state = fullJar();
    grow(state, 5 * DAY_MS);
    const back = comeBack(state, -30 * DAY_MS);
    expect(back.items).toEqual(state.items);
    // It carries on from the new time, and does not wait for the old one to come round again.
    catchUp(back, NOW - 29 * DAY_MS);
    expect(back.items[0]!.age).toBe(6 * DAY_MS);
  });

  it("is counted once, however often the page is opened", () => {
    let state = fullJar();
    for (let hour = 1; hour <= 24; hour++) state = comeBack(state, (hour * DAY_MS) / 24);
    expect(state.items[0]!.age).toBe(DAY_MS);
  });
});

it("leaves everything where the player put it, all the way to maturity", () => {
  const state = fullJar();
  const before = structuredClone(withoutAge(state));
  const soil = state.soil;
  for (let day = 1; day <= 20; day++) catchUp(state, NOW + day * DAY_MS);
  expect(withoutAge(state)).toEqual(before);
  expect(state.soil).toBe(soil);
});

it("keeps growth when an earlier step is undone", () => {
  const state = fullJar();
  const history = new History();
  const item = nextItem(state, "fern");
  placeItem(state, item);
  history.record(placedChange(item.id));
  history.record(removeItem(state, state.items[1]!.id));
  grow(state, 3 * DAY_MS);
  history.undo(state);
  history.undo(state);
  expect(state.items).toHaveLength(30);
  expect(state.items[0]!.age).toBe(3 * DAY_MS);
  expect(state.items[2]!.age).toBe(3 * DAY_MS);
});

it("shows growth evenly on the way back, however long it was", () => {
  for (const away of [DAY_MS / 12, 2 * DAY_MS, 60 * DAY_MS]) {
    for (const left of [0, 3 * DAY_MS, 13 * DAY_MS]) {
      const today = left + away;
      const steps = Array.from({ length: 11 }, (_, i) => ageBetween(left, today, i / 10));
      expect([steps[0], steps[10]]).toEqual([left, today]);
      const whole = growthAt(today) - growthAt(left);
      steps.forEach((age, i) => expect((growthAt(age) - growthAt(left)) / whole).toBeCloseTo(i / 10, 3));
    }
  }
  // Grown plants have nothing to show.
  expect(ageBetween(MATURE_MS, 2 * MATURE_MS, 0.5)).toBeGreaterThanOrEqual(MATURE_MS);
});
