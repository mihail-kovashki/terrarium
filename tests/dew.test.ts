import { describe, expect, it } from "vitest";
import { createDew, DEW, dampnessOf, dewAtHour } from "../src/sim/dew";
import { JAR } from "../src/sim/jar";
import { createSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";
import { VESSELS } from "../src/sim/vessels";
import { fromCore } from "../src/sim/vessel";
import { alongWall, onWall } from "../src/sim/wall";

const sum = (values: Uint8Array) => values.reduce((all, value) => all + value, 0);
/** The amount of dew at a place on the glass. */
const at = (amounts: Uint8Array, along: number, y: number, rim = JAR.rim) =>
  amounts[(Math.floor((y / rim) * DEW.rows) * DEW.columns + Math.floor(along * DEW.columns)) * 2]!;

describe("dew", () => {
  it("gathers at night, is thickest at sunrise and is gone from midday until the evening", () => {
    expect(dewAtHour(6)).toBeCloseTo(1);
    expect(dewAtHour(23)).toBeGreaterThan(0.2);
    expect(dewAtHour(9)).toBeLessThan(dewAtHour(7));
    for (const hour of [12, 15, 19]) expect(dewAtHour(hour)).toBe(0);
    for (let hour = 0; hour < 24; hour += 0.1) expect(Math.abs(dewAtHour(hour) - dewAtHour((hour + 0.1) % 24))).toBeLessThan(0.06);
  });

  it("likes water in the jar", () => {
    const state = createJar(1, 0);
    expect(dampnessOf(state, 0.6)).toBeGreaterThan(dampnessOf(state, undefined));
  });

  it("finds the same place on the glass both ways, in every vessel", () => {
    for (const vessel of VESSELS.values()) {
      for (let along = 0.003; along < 1; along += 0.01) {
        const { x, z } = onWall(vessel, along);
        expect(fromCore(vessel, x, z)).toBeCloseTo(vessel.innerRadius, 5);
        expect(alongWall(vessel, x, z), `${vessel.name} ${along}`).toBeCloseTo(along, 4);
      }
    }
  });

  it("lies above the ground and the water only", () => {
    const dew = createDew(JAR, 1);
    dew.cover(createSoil(1), 1);
    dew.settle(1);
    dew.step(0.1, true);
    expect(at(dew.amounts, 0.2, 0.7)).toBe(0);
    expect(sum(dew.amounts)).toBeGreaterThan(1e5);
  });

  it("dries off after spraying until nothing is left, and then has nothing more to do", () => {
    const dew = createDew(JAR, 1);
    dew.cover(createSoil(1), undefined);
    dew.step(0.1, false);
    expect(dew.any).toBe(false);
    for (let i = 0; i < 10; i++) dew.spray(0.99, 1.6, 0.1);
    dew.step(0.1, false);
    expect(at(dew.amounts, 0.99, 1.6)).toBeGreaterThan(100);
    // It goes on around the back.
    expect(at(dew.amounts, 0.005, 1.6)).toBeGreaterThan(20);
    for (let i = 0; i < 400; i++) dew.step(1, false);
    expect(sum(dew.amounts)).toBe(0);
    expect(dew.any).toBe(false);
    expect(dew.step(1, false)).toBe(false);
  });

  it("lets drops run down and leave a clear track, and holds them while everything rests", () => {
    const dew = createDew(JAR, 2);
    dew.cover(createSoil(1), undefined);
    dew.settle(1);
    for (let i = 0; i < 3000 && dew.runs.length === 0; i++) dew.step(1 / 30, true);
    const { along, y } = dew.runs[0]!;
    for (let i = 0; i < 30; i++) dew.step(1 / 30, false);
    expect(dew.runs[0]!.y).toBe(y);
    for (let i = 0; i < 60; i++) dew.step(1 / 30, true);
    expect(dew.runs[0]!.y).toBeLessThan(y - 0.03);
    expect(at(dew.amounts, along, y)).toBeLessThan(60);
    // They end at the ground.
    dew.settle(0);
    for (let i = 0; i < 30 * 200; i++) dew.step(1 / 30, true);
    expect(dew.runs).toHaveLength(0);
  });

  it("can be wiped off with a finger", () => {
    const dew = createDew(JAR, 3);
    dew.cover(createSoil(1), undefined);
    dew.settle(1);
    dew.wipe(0.4, 1.5, 0.06);
    dew.step(0.1, false);
    expect(at(dew.amounts, 0.4, 1.5)).toBeLessThan(15);
  });
});
