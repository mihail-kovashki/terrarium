import { describe, expect, it } from "vitest";
import { allModels } from "../src/app/models";
import { modelsFor, offers } from "../src/app/offers";
import { nextItem, placeItem } from "../src/sim/items";
import { createJar } from "../src/sim/state";

const { first, more } = offers("forest");
const files = Object.keys(import.meta.glob("../public/models/*.glb"));

describe("what can be put in the jar", () => {
  it("offers a river stone first, and the other rocks one click away", () => {
    expect(first.filter(({ kind }) => kind === "rock").map(({ look }) => look)).toEqual(["river"]);
    expect(more.map(({ look }) => look)).toEqual(expect.arrayContaining(["craggy", "layered"]));
  });

  it("offers a mossy log first, and the other wood one click away", () => {
    expect(first.filter(({ kind }) => kind === "wood").map(({ look }) => look)).toEqual(["forest"]);
    expect(more.map(({ look }) => look)).toEqual(expect.arrayContaining(["driftwood", "root"]));
  });

  it("leaves no model out", () => {
    expect([...first, ...more].flatMap(modelsFor).sort()).toEqual([...allModels()].sort());
  });

  it("has a file for every model", () => {
    for (const name of allModels()) expect(files).toContain(`../public/models/${name}.glb`);
  });

  it.each([...first, ...more].filter(({ look }) => look))("gives $fullLabel each of its shapes in turn", (offer) => {
    const state = createJar(4, 0);
    for (const _ of modelsFor(offer)) placeItem(state, nextItem(state, offer.kind, {}, modelsFor(offer)));
    expect(state.items.map(({ model }) => model).sort()).toEqual([...modelsFor(offer)].sort());
  });
});
