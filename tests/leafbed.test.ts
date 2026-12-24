import { describe, expect, it } from "vitest";
import { offers } from "../src/app/offers";
import { landscapeOf, newJar, waterOf } from "../src/landscape";
import { goOn, NEXT_AFTER, traces } from "../src/sim/craft";
import { isAhead, live, promise } from "../src/sim/finds";
import { DAY_MS, grow } from "../src/sim/growth";
import { isPlant, nextItem, placeItem, reachOf } from "../src/sim/items";
import { BED, gathered, gatherer, gatherOn, keepsakeOf, LEAF_STEPS } from "../src/sim/leafbed";
import { deserialize, serialize } from "../src/sim/save";
import { bed, trail, underTree, type Lie } from "../src/sim/shapes/leafbed";
import type { JarState } from "../src/sim/state";
import { placeIn } from "../src/sim/terrain";

function planted(name: string): JarState {
  const jar = newJar(name, 7, 0);
  const { first, more } = offers(name);
  for (const [what, x, z, scale = 1] of landscapeOf(name).sample) {
    const { kind, models } = [...first, ...more].find((offer) => offer.name === what || offer.models.includes(what))!;
    placeItem(jar, { ...nextItem(jar, kind, { ...placeIn(jar.soil.vessel, x, z), scale }, models.includes(what) ? [what] : models), age: isPlant(kind) ? 20 * DAY_MS : 0 });
  }
  jar.age = 20 * DAY_MS;
  return jar;
}

/** Closes the jar, and opens it again after a while. */
function visit(before: JarState, away = DAY_MS): JarState {
  const read = deserialize(serialize(before), 0);
  if (!read.ok) throw new Error(read.reason);
  const jar = read.state;
  const water = waterOf(landscapeOf(jar.landscape));
  grow(jar, away);
  goOn(jar, water, away);
  gatherOn(jar, water, away);
  return jar;
}

const visits = (jar: JarState, many: number): JarState => (many === 0 ? jar : visits(visit(jar), many - 1));

/** What the player placed, without its age. */
const own = ({ items }: JarState) => JSON.stringify(items.map(({ id, kind, model, x, z, turn, scale, lift, seed }) => ({ id, kind, model, x: x + 0, z: z + 0, turn, scale, lift, seed })));

describe("the hedgehog's bed", () => {
  it("is one step further after each absence, however long, and moves nothing of the player's", () => {
    let jar = planted("last-slice");
    const before = own(jar);
    const seen: number[] = [];
    for (const days of [1, 9, 0.5, 400, 1, 3]) {
      jar = visit(jar, days * DAY_MS);
      seen.push(gathered(jar).length);
      expect(own(jar)).toBe(before);
    }
    expect(seen).toEqual([1, 2, 3, 4, 5, 5]);
    expect(gathered(visit(jar, NEXT_AFTER / 2))).toEqual(gathered(jar));
  });

  it("goes from under a tree to where the hedgehog sleeps", () => {
    const jar = visits(planted("last-slice"), LEAF_STEPS);
    const steps = gathered(jar);
    const { x, z } = gatherer(jar)!;
    expect(steps[0]!.plant).toBe("cherry");
    expect(Math.hypot(steps[0]!.x - x, steps[0]!.z - z)).toBeGreaterThan(0.3);
    for (const step of steps.slice(2)) expect([step.x, step.z]).toEqual([x, z]);
  });

  it("lies beside a hedgehog that is up, and stays there", () => {
    let jar = visits(planted("toadstool-lane"), BED);
    const { x, z } = gathered(jar)[2]!;
    const hedgehog = gatherer(jar)!;
    expect(Math.hypot(x - hedgehog.x, z - hedgehog.z)).toBeGreaterThan(reachOf(hedgehog));
    jar = visits(jar, 3);
    for (const step of gathered(jar).slice(2)) expect([step.x, step.z]).toEqual([x, z]);
  });

  it("never has the same thing beside it twice in a row, once it is lived in", () => {
    let jar = visits(planted("last-slice"), LEAF_STEPS);
    const seen = [keepsakeOf(gathered(jar).at(-1)!)];
    for (let i = 0; i < 12; i++) {
      jar = visit(jar);
      seen.push(keepsakeOf(gathered(jar).at(-1)!));
      expect(seen.at(-1)).not.toBe(seen.at(-2));
    }
    expect(new Set(seen).size).toBeGreaterThan(2);
  });

  it("comes along when the hedgehog was put elsewhere, and goes when it goes", () => {
    const jar = visits(planted("last-slice"), LEAF_STEPS);
    const hedgehog = gatherer(jar)!;
    Object.assign(hedgehog, { x: 0.05, z: -0.7 });
    const moved = gathered(visit(jar));
    expect(moved).toHaveLength(LEAF_STEPS);
    expect(moved[3]).toMatchObject({ x: 0.05, z: -0.7 });
    jar.items = jar.items.filter((item) => item !== hedgehog);
    expect(gathered(visit(jar))).toEqual([]);
  });

  it("begins only where there is a hedgehog, and leaves the mouse and its boat alone", () => {
    expect(visit(planted("nearly-home")).finds.some(({ what }) => what === "bed")).toBe(false);
    const jar = visits(planted("campfire"), LEAF_STEPS);
    expect(gathered(jar)).toHaveLength(LEAF_STEPS);
    expect(traces(jar)).toHaveLength(LEAF_STEPS);
  });

  it("is no bud, and takes no room from what comes by itself", () => {
    const jar = visits(planted("last-slice"), LEAF_STEPS);
    const steps = gathered(jar);
    for (const find of steps) expect(isAhead(find, 0)).toBe(false);
    live(jar, { mushrooms: 3, flower: 3, snail: 2 }, undefined, undefined, true, "summer", 3);
    expect(promise(jar, { mushrooms: 3, flower: 3 }, undefined, "summer")).toBeDefined();
    expect(gathered(jar)).toEqual(steps);
  });

  it("always looks the same for the same seed, and different at every step", () => {
    const lie: Lie = { floor: (x) => x * 0.1, open: () => true, size: 1 };
    const [tree, home] = [{ x: 0.5, z: 0 }, { x: -0.3, z: 0.2 }];
    const shapes = () => [
      ...[1, 2, 3, 4].map((step) => underTree(9, "maple", step, lie, tree)),
      trail(9, "maple", lie, tree, home),
      bed(9, null, lie, home, 0.195, 1, undefined),
      ...[0, 1, 2, 3].map((keepsake) => bed(9, null, lie, home, 0.195, 1, { eye: 0, keepsake })),
    ];
    const all = shapes();
    expect(shapes()).toEqual(all);
    expect(new Set(all.map(({ positions }) => positions.length)).size).toBe(all.length);
    for (const { positions } of all) expect(positions.every(Number.isFinite)).toBe(true);
  });
});
