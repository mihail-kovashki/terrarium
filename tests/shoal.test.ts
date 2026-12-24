import { expect, it } from "vitest";
import { canSwim, createShoal, stepShoal, type Pool } from "../src/sim/shoal";
import { TANK } from "../src/sim/tank";
import { fromCore } from "../src/sim/vessel";

const level = 1.78;
/** Flat ground with a tall stone in the middle. */
const floor = (x: number, z: number) => (Math.hypot(x, z) < 0.35 ? 1.1 : 0.5);
const pool: Pool = { vessel: TANK, level, floor };

it("keeps every fish in the water, off the glass and out of the stones", () => {
  for (const seed of [1, 2, 3]) {
    const shoal = createShoal(seed, 9, pool);
    // Only the worst of 27,000 places is compared, because comparing each of them takes seconds.
    let [furthest, highest, clearance] = [0, 0, Infinity];
    for (let i = 0; i < 3000; i++) {
      stepShoal(shoal, pool, 1 / 25);
      for (const { x, y, z } of shoal.fish) {
        furthest = Math.max(furthest, fromCore(TANK, x, z));
        highest = Math.max(highest, y);
        clearance = Math.min(clearance, y - floor(x, z));
      }
    }
    expect(furthest).toBeLessThan(TANK.innerRadius - 0.1);
    expect(highest).toBeLessThan(level);
    expect(clearance).toBeGreaterThan(0);
  }
});

it("lets them swim calmly and turn without jumping", () => {
  const shoal = createShoal(4, 9, pool);
  let farthest = 0;
  const start = { ...shoal.fish[0]! };
  for (let i = 0; i < 3000; i++) {
    const before = shoal.fish.map((one) => ({ ...one }));
    stepShoal(shoal, pool, 1 / 25);
    shoal.fish.forEach((one, k) => {
      expect(Math.hypot(one.x - before[k]!.x, one.z - before[k]!.z) * 25).toBeLessThan(0.5);
      expect(Math.abs(one.turn - before[k]!.turn) * 25).toBeLessThan(2);
    });
    farthest = Math.max(farthest, Math.abs(shoal.fish[0]!.x - start.x));
  }
  expect(farthest).toBeGreaterThan(0.8);
});

it("swims the same way for the same seed", () => {
  expect(createShoal(5, 9, pool)).toEqual(createShoal(5, 9, pool));
  expect(createShoal(5, 9, pool)).not.toEqual(createShoal(6, 9, pool));
});

it("copes with ground that rises under them, and with too little water", () => {
  const shoal = createShoal(7, 9, pool);
  const raised = { ...pool, floor: () => 1.2 };
  stepShoal(shoal, raised, 1 / 25);
  for (const { y } of shoal.fish) expect(y).toBeGreaterThan(1.2);
  expect(canSwim(pool)).toBe(true);
  expect(canSwim({ ...pool, level: 0.8 })).toBe(false);
});
