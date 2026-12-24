import { expect, it } from "vitest";
import { ItemsView } from "../src/render/items";
import { newJar } from "../src/landscape";
import { nextItem, placeItem } from "../src/sim/items";

it("draws something anew when it is given another shape where it stands", () => {
  const state = newJar("forest", 3, 0);
  placeItem(state, { ...nextItem(state, "ornament", { x: 0.2, z: 0.1 }), model: "ornament-hedgehog-asleep" });
  const view = new ItemsView(state);
  const [item] = state.items;
  const mesh = () => view.group.children.find(({ userData }) => userData.id === item!.id);

  const asleep = mesh();
  view.refresh(state);
  expect(mesh()).toBe(asleep);

  item!.model = "ornament-hedgehog-lantern";
  view.refresh(state);
  expect(mesh()).toBeDefined();
  expect(mesh()).not.toBe(asleep);
});

it("lets everything lie as after a reload when one of the lower things was swapped", () => {
  const state = newJar("forest", 3, 0);
  for (const x of [0, 0.12]) placeItem(state, { ...nextItem(state, "ornament", { x, z: 0 }), model: "ornament-hedgehog-asleep" });
  const view = new ItemsView(state);
  const heights = ({ lying }: ItemsView) => state.items.map(({ id }) => lying.poses.get(id)!.y);
  const before = heights(view);
  expect(before[1]).toBeGreaterThan(before[0]! + 0.05);

  for (const model of ["ornament-hedgehog-lantern", "ornament-hedgehog-asleep"]) {
    state.items[0]!.model = model;
    view.refresh(state);
    expect(heights(view)).toEqual(heights(new ItemsView(state)));
  }
  expect(heights(view)).toEqual(before);
});
