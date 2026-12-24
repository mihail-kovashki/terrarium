import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ItemsView } from "../src/render/items";
import { nextItem, placeItem, type Item } from "../src/sim/items";
import { createJar } from "../src/sim/state";

/** A jar with a fern, and something in hand beside it. */
function jarWith(kind: string, scale: number) {
  const jar = createJar(3, 0);
  placeItem(jar, { ...nextItem(jar, "fern", { x: 0.45, z: 0 }), age: 6e8 });
  const view = new ItemsView(jar);
  view.weighs = { falls: true, shakes: true };
  const item: Item = { ...nextItem(jar, kind, { x: -0.3, z: 0 }), scale };
  const meshOf = (id: number) => view.group.children.find((mesh) => mesh.userData.id === id)!;
  const step = (seconds: number, each: () => void = () => {}) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      view.step(jar.soil, 1 / 60);
      each();
    }
  };
  const carry = () => {
    view.sync(jar, item);
    view.attention = { held: item.id };
    step(1);
  };
  const letGo = () => {
    placeItem(jar, item);
    view.attention = {};
    view.sync(jar);
  };
  return { jar, view, item, mesh: () => meshOf(item.id), fern: () => meshOf(jar.items[0]!.id), step, carry, letGo };
}

describe("something heavy", () => {
  it("stays behind the hand and catches up with it", () => {
    const { item, mesh, step, carry } = jarWith("rock", 1.6);
    carry();
    item.x += 0.1;
    step(1 / 60);
    expect(mesh().position.x).toBeLessThan(item.x - 0.02);
    step(1.5);
    expect(mesh().position.x).toBe(item.x);
  });

  it("only ever comes down, and rests exactly where it always did", () => {
    const { jar, mesh, step, carry, letGo } = jarWith("rock", 1.6);
    carry();
    letGo();
    let last = Infinity;
    step(2, () => {
      expect(mesh().position.y).toBeLessThanOrEqual(last + 1e-6);
      last = mesh().position.y;
    });
    const plain = new ItemsView(jar);
    plain.step(jar.soil, 0.1);
    const there = plain.group.children.find((one) => one.userData.id === mesh().userData.id)!;
    expect(mesh().position.distanceTo(there.position)).toBeLessThan(1e-3);
    expect(mesh().quaternion.angleTo(there.quaternion)).toBeLessThan(1e-3);
  });

  it("lands once, and shakes the plant beside it, which then stands as before", () => {
    const { view, fern, step, carry, letGo } = jarWith("rock", 1.6);
    const landed: number[] = [];
    view.onLand = (_, heft) => landed.push(heft);
    carry();
    letGo();
    let far = 0;
    step(2.5, () => (far = Math.max(far, fern().quaternion.angleTo(new THREE.Quaternion()))));
    expect(landed).toHaveLength(1);
    expect(landed[0]).toBeGreaterThan(0.3);
    expect(far).toBeGreaterThan(0.005);
    expect(fern().quaternion.angleTo(new THREE.Quaternion())).toBe(0);
  });

  it("is not what a plant is", () => {
    const { view, item, mesh, step, carry, letGo } = jarWith("fern", 1);
    const landed: number[] = [];
    view.onLand = (_, heft) => landed.push(heft);
    carry();
    item.x += 0.1;
    step(1 / 60);
    expect(mesh().position.x).toBe(item.x);
    letGo();
    step(1);
    expect(landed).toEqual([0]);
  });
});
