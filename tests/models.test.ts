import { describe, expect, it } from "vitest";
import { nextItem, placeItem } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { addModel, itemShape } from "../src/sim/shapes";
import { rock } from "../src/sim/shapes/rock";
import { createJar } from "../src/sim/state";

const MODELS = ["rock-river-round", "rock-craggy-tall", "rock-layered-flat"];

describe("ready-made models", () => {
  it("gives rocks placed in a row different models, starting anywhere", () => {
    const first = new Set<string | null>();
    for (let seed = 0; seed < 30; seed++) {
      const state = createJar(seed, 0);
      for (let i = 0; i < 3; i++) placeItem(state, nextItem(state, "rock", {}, MODELS));
      expect(new Set(state.items.map(({ model }) => model))).toEqual(new Set(MODELS));
      first.add(state.items[0]!.model);
    }
    expect(first).toEqual(new Set(MODELS));
  });

  it("keeps each rock's model across a reload, whatever is on offer by then", () => {
    const state = createJar(1, 0);
    for (let i = 0; i < 10; i++) placeItem(state, nextItem(state, "rock", {}, MODELS));
    const loaded = deserialize(serialize(state), 0);
    expect(loaded.ok && loaded.state.items).toEqual(state.items);
  });

  it("leaves rocks from before there were models as they were", () => {
    const state = createJar(1, 0);
    placeItem(state, nextItem(state, "rock"));
    const old = JSON.parse(serialize(state));
    old.version = 6;
    for (const item of old.items) delete item.model;
    const loaded = deserialize(JSON.stringify(old), 0);
    expect(loaded.ok && loaded.state.items).toEqual(state.items);
    expect(state.items[0]!.model).toBeNull();
  });

  it("draws a rock in code when its model is missing", () => {
    addModel("known", rock(1));
    expect(itemShape("rock", 5, 0, "known")).toEqual(rock(1));
    expect(itemShape("rock", 5, 0, "missing")).toEqual(rock(5));
  });
});
