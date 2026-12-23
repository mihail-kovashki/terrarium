import { describe, expect, it } from "vitest";
import { allModels } from "../src/app/models";
import { offers } from "../src/app/offers";
import { nextItem, placeItem } from "../src/sim/items";
import { createJar } from "../src/sim/state";

const { first, more } = offers("forest");
const files = Object.keys(import.meta.glob("../public/models/*.glb", { query: "?url" }));

describe("what can be put in the jar", () => {
  it("offers a river stone first, and the other rocks one click away", () => {
    expect(first.filter(({ kind }) => kind === "rock").map(({ name }) => name)).toEqual(["rock-river"]);
    expect(more.map(({ name }) => name)).toEqual(expect.arrayContaining(["rock-craggy", "rock-layered"]));
  });

  it("offers a mossy log first, and the other wood one click away", () => {
    expect(first.filter(({ kind }) => kind === "wood").map(({ name }) => name)).toEqual(["wood-forest"]);
    expect(more.map(({ name }) => name)).toEqual(expect.arrayContaining(["wood-driftwood", "wood-root"]));
  });

  it("leaves no model out", () => {
    expect([...first, ...more].flatMap(({ models }) => models).sort()).toEqual([...allModels()].sort());
  });

  it("has a file for every model", () => {
    for (const name of allModels()) expect(files).toContain(`../public/models/${name}.glb`);
  });

  it.each([...first, ...more].filter(({ models }) => models.length))("gives $label each of its shapes in turn", (offer) => {
    const state = createJar(4, 0);
    for (const _ of offer.models) placeItem(state, nextItem(state, offer.kind, {}, offer.models));
    expect(state.items.map(({ model }) => model).sort()).toEqual([...offer.models].sort());
  });
});
