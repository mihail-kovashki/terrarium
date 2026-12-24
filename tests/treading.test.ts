import { expect, it } from "vitest";
import { createTreading } from "../src/app/treading";
import { newJar } from "../src/landscape";
import type { Bed } from "../src/sim/layers";
import { createTrodden } from "../src/sim/path";
import type { Spot } from "../src/sim/rake";

/** A hand over the ground, and every step to undo that it made. */
function hand() {
  const state = newJar("nearly-home", 7, 0);
  let bed: Bed = { ...state, trails: [] };
  const done: { what: string; before: Bed }[] = [];
  const tool = createTreading({ bed: () => bed, age: () => 0, change: (next) => void (bed = next), moved() {}, finish: (before, what) => void done.push({ before, what }) });
  const drag = (wipes: boolean, ...way: Spot[]) => {
    tool.press(way[0]!, wipes);
    way.slice(1).forEach((to, i) => {
      const from = way[i]!;
      for (let k = 1; k <= 20; k++) tool.move({ x: from.x + ((to.x - from.x) * k) / 20, z: from.z + ((to.z - from.z) * k) / 20 });
    });
  };
  const worn = (x: number, z: number, trails = bed.trails) => {
    const field = createTrodden(state.soil.vessel);
    field.follow(trails, 0);
    return field.at(x, z);
  };
  return { tool, drag, worn, done, trails: () => bed.trails };
}
const [left, right] = [{ x: -0.6, z: 0 }, { x: 0.6, z: 0 }];

it("makes each way there and back a step of its own, also within one press", () => {
  const { tool, drag, worn, done } = hand();
  drag(false, left, right, left, right);
  tool.settle();
  expect(done.map(({ what }) => what)).toEqual(["Trod a path", "Trod a path", "Trod a path"]);
  const deep = [...done.map(({ before }) => worn(0, 0, before.trails)), worn(0, 0)];
  for (let i = 1; i < deep.length; i++) expect(deep[i]!).toBeGreaterThan(deep[i - 1]! + 0.08);
});

it("doesn't take a bend or a trembling hand for turning back", () => {
  const { tool, drag, done } = hand();
  const bend = Array.from({ length: 30 }, (_, i) => ({ x: Math.cos(i / 6) * 0.4, z: Math.sin(i / 6) * 0.4 }));
  drag(false, ...bend.map(({ x, z }, i) => ({ x: x + (i % 2) * 0.02, z: z - (i % 3) * 0.01 })));
  tool.settle();
  expect(done).toHaveLength(1);
});

it("wipes a wrong fork away and leaves the way it came from", () => {
  const { tool, drag, worn, done } = hand();
  const fork = [{ x: 0, z: 0 }, { x: 0.1, z: 0.6 }] as const;
  for (let i = 0; i < 3; i++) drag(false, left, right);
  for (let i = 0; i < 3; i++) drag(false, ...fork);
  tool.settle();
  const [way, wrong] = [worn(0, 0.0), worn(0.07, 0.4)];
  expect(wrong).toBeGreaterThan(0.5);
  drag(true, { x: 0.1, z: 0.66 }, { x: 0.025, z: 0.15 });
  tool.settle();
  expect(done.at(-1)!.what).toBe("Wiped a path away");
  expect(worn(0.07, 0.4)).toBeLessThan(0.02);
  for (const x of [-0.4, -0.1, 0.1, 0.4]) expect(worn(x, 0)).toBeGreaterThan(0.55);
  expect(way).toBeGreaterThan(0.55);
});

it("wipes nothing beside a path, and puts back what it wiped when it is dropped", () => {
  const { tool, drag, done, trails } = hand();
  drag(false, left, right);
  tool.settle();
  const there = trails();
  drag(true, { x: -0.5, z: 0.3 }, { x: 0.5, z: 0.3 });
  tool.settle();
  expect(trails()).toBe(there);
  expect(done).toHaveLength(1);
  drag(true, { x: 0, z: 0.3 }, { x: 0, z: -0.3 });
  expect(trails()).toHaveLength(2);
  tool.cancel();
  expect(trails()).toBe(there);
});
