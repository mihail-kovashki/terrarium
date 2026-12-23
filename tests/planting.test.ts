import { describe, expect, it } from "vitest";
import { pictured, plantAsPictured } from "../src/app/planting";
import { LANDSCAPES, newJar, PICTURE_SEED, vesselOf } from "../src/landscape";
import type { ItemsView } from "../src/render/items";
import { placementOf, type Item } from "../src/sim/items";

/** Leaves everything where it is put, since the models are not there without a browser. */
const view = { placeInHand: (item: Item) => placementOf(item), sync() {}, step() {} } as unknown as ItemsView;

const planted = (name: string, seed: number, nextId = 1) => {
  const state = { ...newJar(name, seed, 0, vesselOf(name)), nextId };
  plantAsPictured(state, view, pictured(name));
  return state;
};
const withoutIds = (items: readonly Item[]) => items.map((item) => ({ ...item, id: 0 }));

describe("a planted jar", () => {
  it.each([...LANDSCAPES.keys()])("looks like the picture of %s, whatever its own seed", (name) => {
    const picture = planted(name, PICTURE_SEED);
    const own = planted(name, 90210);
    expect(own.items).toEqual(picture.items);
    expect(own.soil).toEqual(picture.soil);
    expect(own.seed).toBe(90210);
  });

  it("looks the same after something else was put in and taken out", () => {
    const later = planted("red-canyon", 3, 12);
    expect(withoutIds(later.items)).toEqual(withoutIds(planted("red-canyon", 3).items));
    expect(later.items[0]!.id).toBe(12);
    expect(new Set(later.items.map(({ id }) => id)).size).toBe(later.items.length);
  });
});
