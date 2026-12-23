import { expect, it } from "vitest";
import { JAR } from "../src/sim/jar";
import { deserialize, serialize } from "../src/sim/save";
import { MOST_PIECES, strew, sweep } from "../src/sim/scatter";
import { createJar } from "../src/sim/state";

const seeds = (count: number) => Array.from({ length: count }, (_, i) => i * 77);

it("strews pieces within reach and off the glass", () => {
  const pieces = strew(JAR, [], "leaves", { x: 1, z: 0, reach: 0.4 }, seeds(200));
  expect(pieces.length).toBeGreaterThan(50);
  for (const { x, z } of pieces) {
    expect(Math.hypot(x - 1, z)).toBeLessThan(0.402);
    expect(Math.hypot(x, z)).toBeLessThan(JAR.innerRadius);
  }
});

it("never holds more than can be drawn", () => {
  expect(strew(JAR, [], "pebbles", { x: 0, z: 0, reach: 0.5 }, seeds(5000))).toHaveLength(MOST_PIECES);
});

it("sweeps away only what is within reach", () => {
  const pieces = strew(JAR, [], "leaves", { x: 0, z: 0, reach: 0.9 }, seeds(300));
  const left = sweep(pieces, { x: 0.3, z: 0, reach: 0.3 });
  expect(left).toEqual(pieces.filter(({ x, z }) => Math.hypot(x - 0.3, z) > 0.3));
  expect(sweep(left, { x: 0.3, z: 0, reach: 0.3 })).toBe(left);
});

it("saves pieces exactly, and gives older jars none", () => {
  const state = createJar(1, 0);
  for (const what of ["leaves", "something newer", "leaves"]) state.scatter = strew(state.soil.vessel, state.scatter, what, { x: 0, z: 0, reach: 0.6 }, seeds(20));
  const saved = serialize(state);
  expect(deserialize(saved, 0)).toEqual({ ok: true, state });
  const { scatter, ...old } = JSON.parse(saved);
  expect(scatter.kinds).toHaveLength(2);
  expect(deserialize(JSON.stringify({ ...old, version: 12 }), 0)).toEqual({ ok: true, state: { ...state, scatter: [] } });
});
