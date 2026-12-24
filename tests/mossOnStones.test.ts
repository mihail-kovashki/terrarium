import { afterEach, expect, it } from "vitest";
import type * as THREE from "three";
import { newJar } from "../src/landscape";
import { ItemsView } from "../src/render/items";
import { letAge, YEAR_MS } from "../src/sim/growth";
import type { Item } from "../src/sim/items";

afterEach(() => letAge(false));

const ITEM: Item = { id: 1, group: null, kind: "rock", seed: 5, x: 0, z: 0, turn: 0, scale: 1, age: 0, trim: null, put: null, cut: null, snips: [], model: null, moss: 0, tilt: null, lift: 0 };

/** How mossy the stone is drawn, at its least and at its most, once everything has settled. */
function drawn(moss: number, beside: Item[] = []) {
  const state = newJar("forest", 3, 0);
  state.items = [{ ...ITEM, moss }, ...beside];
  const view = new ItemsView(state);
  const settle = () => {
    for (let i = 0; i < 100; i++) view.step(state.soil, 0.05);
    const stone = view.group.children.find((child) => child.userData.id === 1) as THREE.Mesh;
    const values = [...(stone.geometry.getAttribute("moss")?.array ?? [0])];
    return { least: values.reduce((a, b) => Math.min(a, b)), most: values.reduce((a, b) => Math.max(a, b)) };
  };
  return { state, view, settle };
}
const old: Item = { ...ITEM, id: 2, kind: "moss", x: 0.9, age: YEAR_MS };

it("draws the moss that a stone has of its own, and takes it off again", () => {
  const { state, view, settle } = drawn(0.5);
  expect(settle()).toEqual({ least: 0.5, most: 0.5 });
  state.items = [{ ...state.items[0]!, moss: 0 }];
  view.sync(state);
  expect(settle()).toEqual({ least: 0, most: 0 });
});

it("lets old moss creep onto a stone, over what it has, and go when it is taken away", () => {
  letAge(true);
  const { state, view, settle } = drawn(0.25, [old]);
  const { least, most } = settle();
  expect(least).toBe(0.25);
  expect(most).toBeGreaterThan(0.3);
  state.items = state.items.slice(0, 1);
  view.sync(state);
  expect(settle()).toEqual({ least: 0.25, most: 0.25 });
});
