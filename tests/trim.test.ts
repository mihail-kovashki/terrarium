import { describe, expect, it } from "vitest";
import { ageAt, catchUp, DAY_MS, growthAt, looksAge, MATURE_MS, trimPlant } from "../src/sim/growth";
import { arrangedChange, arrangementOf, History } from "../src/sim/history";
import { nextItem, placeItem } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { createJar } from "../src/sim/state";

function jarWithFern(age: number) {
  const state = createJar(4, 0);
  const fern = { ...nextItem(state, "fern"), age };
  placeItem(state, fern);
  return { state, fern };
}

describe("trimming", () => {
  it("knows the age for any growth", () => {
    for (const growth of [0, 0.2, 0.7, 1]) expect(growthAt(ageAt(growth))).toBeCloseTo(growth, 9);
  });

  it("makes a plant smaller without changing its age, seed or place", () => {
    const { fern } = jarWithFern(MATURE_MS);
    const before = { ...fern };
    trimPlant(fern, 0.4);
    expect(growthAt(looksAge(fern))).toBeCloseTo(0.6, 6);
    expect({ ...fern, trim: null }).toEqual(before);
  });

  it("keeps its size through time away and a reload", () => {
    const { state, fern } = jarWithFern(5 * DAY_MS);
    trimPlant(fern, 0.3);
    const size = looksAge(fern);
    const opened = deserialize(serialize(state), 0);
    if (!opened.ok) throw new Error(opened.reason);
    expect(opened.state).toEqual(state);
    catchUp(opened.state, 30 * DAY_MS);
    expect(looksAge(opened.state.items[0]!)).toBe(size);
  });

  it("grows on freely once it is back to its real age", () => {
    const { state, fern } = jarWithFern(3 * DAY_MS);
    trimPlant(fern, 5);
    expect(looksAge(fern)).toBe(0);
    trimPlant(fern, -5);
    expect(fern.trim).toBeNull();
    catchUp(state, DAY_MS);
    expect(looksAge(fern)).toBe(4 * DAY_MS);
  });

  it("can be undone, keeping the growth in between", () => {
    const { state, fern } = jarWithFern(DAY_MS);
    const history = new History();
    const before = arrangementOf([fern]);
    trimPlant(fern, 0.1);
    const { trim } = fern;
    history.record(arrangedChange(before, arrangementOf([fern]))!);
    catchUp(state, DAY_MS);
    history.undo(state);
    expect(looksAge(fern)).toBe(2 * DAY_MS);
    history.redo(state);
    expect(fern.trim).toBe(trim);
  });

  it("opens a save from before trimming", () => {
    const { state } = jarWithFern(DAY_MS);
    const old = JSON.parse(serialize(state));
    old.version = 5;
    for (const item of old.items) delete item.trim;
    // The jar had no age of its own then, and takes that of its oldest plant.
    expect(deserialize(JSON.stringify(old), 0)).toEqual({ ok: true, state: { ...state, age: DAY_MS, pages: expect.any(Array) } });
  });
});
