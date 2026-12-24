import { describe, expect, it } from "vitest";
import { groundChange, History, movedChange, placedChange, putOnTop, removeItem } from "../src/sim/history";
import {
  fitPlacement,
  nextItem,
  placeItem,
  placementOf,
  restingHeight,
  SCALE,
  type ItemKind,
} from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { deserialize, serialize } from "../src/sim/save";
import { pullSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

function jarWithItems() {
  const state = createJar(9, 0);
  const kinds: ItemKind[] = ["rock", "wood", "rock", "wood", "rock"];
  for (const [i, kind] of kinds.entries()) {
    const wanted = { x: Math.sin(i * 2) * 0.6, z: Math.cos(i * 2) * 0.6, turn: i * 1.1, scale: 0.8 + i * 0.1, tilt: null, lift: 0 };
    placeItem(state, nextItem(state, kind, wanted));
  }
  return state;
}

describe("placing", () => {
  it("leaves a placement alone when it already fits", () => {
    const wanted = { x: 0.1, z: -0.2, turn: 2, scale: 1.1, tilt: null, lift: 0 };
    expect(fitPlacement(JAR, "rock", wanted)).toEqual(wanted);
  });

  it("keeps everything inside the glass and within size limits", () => {
    for (let i = 0; i < 200; i++) {
      const wanted = { x: Math.cos(i) * 9, z: Math.sin(i * 1.7) * 9, turn: i, scale: (i % 5) * 0.6, tilt: null, lift: 0 };
      const { x, z, turn, scale } = fitPlacement(JAR, "wood", wanted);
      expect(turn).toBe(wanted.turn);
      expect(scale).toBeGreaterThanOrEqual(SCALE.smallest);
      expect(scale).toBeLessThanOrEqual(SCALE.largest);
      for (const end of [-0.56, 0.56]) {
        const endX = x + end * scale * Math.cos(turn);
        const endZ = z - end * scale * Math.sin(turn);
        expect(Math.hypot(endX, endZ)).toBeLessThan(JAR.innerRadius + 0.005);
      }
    }
  });

  it("survives a reload exactly", () => {
    const state = jarWithItems();
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
  });

  it("rides on the soil and nothing else about it changes", () => {
    const state = jarWithItems();
    const item = state.items[0]!;
    const before = structuredClone(state.items);
    const height = restingHeight(state.soil, item);
    state.soil = pullSoil(state.soil, item.x, item.z, 0.3);
    expect(restingHeight(state.soil, item)).toBeGreaterThan(height + 0.15);
    expect(state.items).toEqual(before);
  });
});

describe("undo", () => {
  it("takes back each kind of step in turn, and puts them all on again", () => {
    const state = jarWithItems();
    const history = new History();
    const snapshots = [structuredClone(state.items)];
    const step = (change: Parameters<History["record"]>[0]) => {
      history.record(change);
      snapshots.push(structuredClone(state.items));
    };

    const item = nextItem(state, "rock", { x: 0, z: 0, turn: 0, scale: 1 });
    placeItem(state, item);
    step(placedChange(item.id));

    const before = placementOf(item);
    const after = fitPlacement(JAR, "rock", { x: 0.4, z: 0.1, turn: 1.5, scale: 1.3, tilt: null, lift: 0 });
    Object.assign(item, after);
    step(movedChange(item.id, before, after));

    const first = state.items[0]!;
    const was = placementOf(first);
    first.x += 0.05;
    const raised = putOnTop(state, first.id);
    expect(state.items.at(-1)).toBe(first);
    step(movedChange(first.id, was, placementOf(first), raised));

    const { soil, layers, scatter, lines, furrows, trails } = state;
    state.soil = pullSoil(soil, 0, 0, 0.2);
    step(groundChange({ soil, layers, scatter, lines, furrows, trails }, { soil: state.soil, layers, scatter, lines, furrows, trails }));

    step(removeItem(state, state.items[2]!.id));

    for (let i = snapshots.length - 2; i >= 0; i--) {
      history.undo(state);
      expect(state.items).toEqual(snapshots[i]);
    }
    expect(state.soil).toBe(soil);
    for (let i = 1; i < snapshots.length; i++) {
      history.redo(state);
      expect(state.items).toEqual(snapshots[i]);
    }
  });
});
