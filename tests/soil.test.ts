import { describe, expect, it } from "vitest";
import { History, soilChange } from "../src/sim/history";
import { JAR } from "../src/sim/jar";
import { deserialize, serialize } from "../src/sim/save";
import { createSoil, pullSoil, SOIL, soilHeight, type Soil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const cell = (2 * JAR.innerRadius) / (SOIL.size - 1);

function steepest(soil: Soil) {
  let most = 0;
  soil.forEach((height, i) => {
    if ((i + 1) % SOIL.size) most = Math.max(most, Math.abs(soil[i + 1]! - height));
    if (i + SOIL.size < soil.length)
      most = Math.max(most, Math.abs(soil[i + SOIL.size]! - height));
  });
  return most / cell;
}

describe("soil", () => {
  it("rises where it is pulled and stays put elsewhere", () => {
    const before = createSoil(1);
    const after = pullSoil(before, 0.4, 0, 0.25);
    expect(soilHeight(after, 0.4, 0)).toBeGreaterThan(soilHeight(before, 0.4, 0) + 0.15);
    expect(soilHeight(after, -0.8, 0)).toBe(soilHeight(before, -0.8, 0));
  });

  it("keeps within its limits and free of spikes, however hard it is pulled", () => {
    let soil = createSoil(2);
    for (let i = 0; i < 60; i++) {
      const angle = i * 2.4;
      soil = pullSoil(soil, Math.cos(angle) * 0.7, Math.sin(angle) * 0.7, i % 2 ? 1.5 : -1.5);
      expect(Math.min(...soil)).toBeGreaterThanOrEqual(SOIL.lowest);
      expect(Math.max(...soil)).toBeLessThanOrEqual(SOIL.highest);
      expect(steepest(soil)).toBeLessThan(1.3);
    }
  });

  it("survives a reload exactly", () => {
    const state = createJar(3, 0);
    state.soil = pullSoil(pullSoil(state.soil, 0.31, 0.2, 0.3), -0.5, 0.1, -0.13);
    expect(deserialize(serialize(state), 0)).toEqual({ ok: true, state });
  });

  it("is added level to saves from before there was soil", () => {
    const { seed, view } = createJar(4, 0);
    const old = JSON.stringify({ version: 1, seed, view });
    expect(deserialize(old, 0)).toEqual({ ok: true, state: { ...createJar(4, 0), soil: createSoil(4) } });
  });
});

describe("history", () => {
  it("takes a pull back and puts it on again", () => {
    const state = createJar(5, 0);
    const history = new History();
    const before = state.soil;
    const after = pullSoil(before, 0, 0, 0.3);
    state.soil = after;
    history.record(soilChange(before, after));

    history.undo(state);
    expect(state.soil).toEqual(before);
    expect(history.canUndo).toBe(false);
    history.redo(state);
    expect(state.soil).toEqual(after);
    expect(history.canRedo).toBe(false);
  });
});
