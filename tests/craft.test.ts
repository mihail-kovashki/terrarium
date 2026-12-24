import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { landscapeOf, newJar, waterOf } from "../src/landscape";
import { goOn, NEXT_AFTER, STEPS, traces } from "../src/sim/craft";
import { isAhead, live, openBuds, promise } from "../src/sim/finds";
import { DAY_MS, grow } from "../src/sim/growth";
import { isPlant, nextItem, placeItem, reachOf } from "../src/sim/items";
import { deserialize, serialize } from "../src/sim/save";
import { boatShape, emptyYard, floatingBoat } from "../src/sim/shapes/boat";
import { soilHeight } from "../src/sim/soil";
import type { JarState } from "../src/sim/state";
import { placeIn } from "../src/sim/terrain";

function planted(name: string, mouse?: readonly [number, number]): JarState {
  const jar = newJar(name, 7, 0);
  const { first, more } = offers(name);
  for (const [what, x, z, scale = 1] of landscapeOf(name).sample) {
    const { kind, models } = [...first, ...more].find((offer) => offer.name === what || offer.models.includes(what))!;
    placeItem(jar, { ...nextItem(jar, kind, { ...placeIn(jar.soil.vessel, x, z), scale }, models.includes(what) ? [what] : models), age: isPlant(kind) ? 5 * DAY_MS : 0 });
  }
  if (mouse) placeItem(jar, nextItem(jar, "ornament", { x: mouse[0], z: mouse[1] }, ["ornament-mouse-scarf"]));
  jar.age = 5 * DAY_MS;
  return jar;
}

const waterIn = (jar: JarState) => waterOf(landscapeOf(jar.landscape));

/** Closes the jar, and opens it again after a while. */
function visit(before: JarState, away: number): JarState {
  const read = deserialize(serialize(before), 0);
  if (!read.ok) throw new Error(read.reason);
  grow(read.state, away);
  goOn(read.state, waterIn(read.state), away);
  return read.state;
}

/** Everything but the traces and the time. */
const own = ({ items }: JarState) => JSON.stringify(items.map(({ id, kind, model, x, z, turn, scale, lift, seed }) => ({ id, kind, model, x: x + 0, z: z + 0, turn, scale, lift, seed })));

describe("the mouse's boat", () => {
  it("is one step further after each absence, however long, and then stays", () => {
    let jar = planted("nearly-home");
    const before = own(jar);
    const seen: number[] = [];
    for (const days of [1, 9, 0.5, 400, 1, 3, 30]) {
      jar = visit(jar, days * DAY_MS);
      seen.push(traces(jar).length);
      expect(own(jar)).toBe(before);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(new Set(traces(jar).map(({ x, z }) => `${x} ${z}`)).size).toBe(1);
  });

  it("waits while somebody only looks in again", () => {
    const jar = visit(planted("nearly-home"), DAY_MS);
    expect(traces(visit(jar, NEXT_AFTER / 2))).toHaveLength(1);
  });

  it("begins only where there is a mouse, and goes with it", () => {
    expect(visit(planted("forest"), DAY_MS).finds).toEqual([]);
    const jar = visit(visit(planted("nearly-home"), DAY_MS), DAY_MS);
    jar.items = jar.items.filter(({ model }) => !model?.startsWith("ornament-mouse"));
    expect(visit(jar, DAY_MS).finds).toEqual([]);
  });

  it("stands in nobody's way, and moves when something is put there", () => {
    let jar = visit(visit(planted("nearly-home"), DAY_MS), DAY_MS);
    const { x, z } = traces(jar)[0]!;
    for (const item of jar.items) expect(Math.hypot(item.x - x, item.z - z)).toBeGreaterThan(reachOf(item) * 0.7);
    placeItem(jar, nextItem(jar, "ornament", { x, z }, ["ornament-basket-empty"]));
    jar = visit(jar, DAY_MS);
    // Either there is another free place, or it waits as it is.
    const now = traces(jar);
    if (now.length === 3) for (const one of now) expect(Math.hypot(one.x - x, one.z - z)).toBeGreaterThan(0.1);
    else expect(now).toHaveLength(2);
  });

  it("floats at last where there is water", () => {
    let jar = planted("forest-pool", [-0.75, 0.3]);
    for (let i = 0; i < STEPS; i++) jar = visit(jar, DAY_MS);
    const steps = traces(jar);
    expect(steps).toHaveLength(STEPS);
    const height = ({ x, z }: { x: number; z: number }) => soilHeight(jar.soil, x, z);
    expect(height(steps[0]!)).toBeGreaterThan(waterIn(jar)!);
    expect(height(steps.at(-1)!)).toBeLessThan(waterIn(jar)!);
    expect(traces(visit(jar, DAY_MS))).toEqual(steps);
  });

  it("finds the water at whatever hour it is ready, also between lilies", () => {
    for (let hour = 0; hour < 12; hour++) {
      let jar = planted("forest-pool", [-0.75, 0.3]);
      jar.age += hour * (DAY_MS / 24);
      for (let i = 0; i < STEPS; i++) jar = visit(jar, DAY_MS);
      const { x, z } = traces(jar).at(-1)!;
      expect(soilHeight(jar.soil, x, z)).toBeLessThan(waterIn(jar)!);
    }
  });

  it("is no bud, and takes no room from what comes by itself", () => {
    let jar = planted("nearly-home");
    for (let i = 0; i < STEPS; i++) jar = visit(jar, DAY_MS);
    const steps = traces(jar);
    for (const find of steps) expect(isAhead(find, 0)).toBe(false);
    expect(openBuds({ ...jar, livedTo: 0 })).toEqual([]);
    live(jar, { mushrooms: 3, flower: 3, snail: 2 }, undefined, undefined, true, "summer", 3);
    expect(promise(jar, { mushrooms: 3, flower: 3 }, undefined, "summer")).toBeDefined();
    expect(traces(jar)).toEqual(steps);
  });

  it("looks different at every step, and always the same for the same nut", () => {
    const shapes = [1, 2, 3, 4, 5].map((step) => boatShape(9, step));
    for (const [i, shape] of shapes.entries()) {
      expect(boatShape(9, i + 1)).toEqual(shape);
      expect(shape.positions.every(Number.isFinite)).toBe(true);
      if (i > 0) expect(shape.positions.length).not.toBe(shapes[i - 1]!.positions.length);
    }
    expect(floatingBoat(9).glow).toBeDefined();
    expect(emptyYard(9, () => 0).positions.length).toBeGreaterThan(0);
  });
});
