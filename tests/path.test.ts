import { describe, expect, it } from "vitest";
import { newJar } from "../src/landscape";
import { DAY_MS } from "../src/sim/growth";
import { paint, type Bed } from "../src/sim/layers";
import { pack, unpack } from "../src/sim/parcel";
import { beginTrail, createTrodden, straightened, walkTo, wipeTrails, type Trail } from "../src/sim/path";
import { deserialize, serialize } from "../src/sim/save";
import { TANK } from "../src/sim/tank";
import { fromCore } from "../src/sim/vessel";
import { JAR } from "../src/sim/jar";
import OLD_LINK from "./saves/parcel-b.txt?raw";

/** Walks from the left to the right and back, so many times. */
const walked = (times: number, at = 0): Trail => {
  let trail = beginTrail({ x: -0.6, z: 0 }, at);
  for (let i = 0; i < times; i++) trail = walkTo(JAR, trail, { x: i % 2 ? -0.66 : 0.66, z: 0 });
  return trail;
};
const wear = (trails: readonly Trail[], age = 0) => {
  const field = createTrodden(JAR);
  field.follow(trails, age);
  return field;
};

describe("a trodden path", () => {
  it("gets a little deeper with each walk, also within one", () => {
    const worn = [1, 2, 3, 6].map((times) => wear([walked(times)]).at(0, 0));
    expect(worn[0]).toBeGreaterThan(0.2);
    expect(worn[0]).toBeLessThan(0.45);
    for (let i = 1; i < worn.length; i++) expect(worn[i]!).toBeGreaterThan(worn[i - 1]! + 0.08);
    expect(worn[3]).toBeLessThan(1);
    // Coming back another time does the same as turning around.
    expect(wear([walked(1), walked(1)]).at(0, 0)).toBeCloseTo(worn[1]!, 1);
    expect(wear([walked(3)]).at(0, 0.5)).toBe(0);
  });

  it("grows over from its edges, and never disappears", () => {
    const trails = [walked(4)];
    /** All of the wear across the path. */
    const across = (age: number) => {
      const field = wear(trails, age);
      return Array.from({ length: 30 }, (_, i) => field.at(0, i * 0.02 - 0.3)).reduce((sum, worn) => sum + worn, 0);
    };
    const left = [0, 10, 40, 400].map((days) => across(days * DAY_MS));
    for (let i = 1; i < left.length; i++) expect(left[i]!).toBeLessThan(left[i - 1]! * 0.98);
    const [now, then, later] = [0, 400, 40_000].map((days) => wear(trails, days * DAY_MS).at(0, 0));
    expect(then!).toBeLessThan(now!);
    expect(later!).toBeGreaterThan(0.45);
    // The edge loses more of itself than the middle.
    const edge = [0, 400].map((days) => wear(trails, days * DAY_MS).at(0, 0.14));
    expect(edge[1]! / edge[0]!).toBeLessThan(then! / now!);
  });

  it("is fresh again where somebody walks it once more", () => {
    const old = walked(3);
    const age = 100 * DAY_MS;
    expect(wear([old, walked(1, age)], age).at(0, 0)).toBeGreaterThan(wear([old, walked(1, 0)], age).at(0, 0) + 0.05);
  });

  it("is drawn the same while it gets longer as when the page is loaded again", () => {
    const field = createTrodden(JAR);
    let trail = beginTrail({ x: -0.6, z: 0.1 }, 0);
    for (let i = 0; i <= 40; i++) {
      trail = walkTo(JAR, trail, { x: -0.6 + i * 0.03, z: 0.1 + Math.sin(i / 5) * 0.1 });
      field.follow([trail], 0);
    }
    const again = wear([trail]);
    for (let i = 0; i < field.cells.length; i += 3) expect(Math.abs(field.cells[i]! - again.cells[i]!)).toBeLessThan(0.03);
    expect(field.follow([trail], 0)).toBe(true);
    const same = [trail];
    field.follow(same, 0);
    expect(field.follow(same, DAY_MS / 10)).toBe(false);
  });

  it("keeps few points, and looks the same with them", () => {
    const trail = walkTo(JAR, walkTo(JAR, walked(5), { x: 0.2, z: 0.6 }), { x: 0.5, z: -0.5 });
    const short = straightened(trail);
    expect(short.places.length).toBeLessThan(trail.places.length / 5);
    const [a, b] = [wear([trail]), wear([short])];
    let most = 0;
    for (let i = 0; i < a.cells.length; i += 3) most = Math.max(most, Math.abs(a.cells[i]! - b.cells[i]!));
    expect(most).toBeLessThan(0.1);
  });

  it("stays inside the glass of every vessel", () => {
    for (const vessel of [JAR, TANK]) {
      const trail = walkTo(vessel, beginTrail({ x: 0, z: 0 }, 0), { x: 9, z: 5 });
      for (let i = 0; i < trail.places.length; i += 2) expect(fromCore(vessel, trail.places[i]!, trail.places[i + 1]!)).toBeLessThanOrEqual(vessel.innerRadius);
    }
  });
});

describe("a path and the rest of the jar", () => {
  const bed = (): Bed => ({ ...newJar("nearly-home", 7, 0), layers: [], scatter: [], lines: [], furrows: [], trails: [straightened(walked(3))] });

  it("is gone where the ground is worked on, and stays beside it", () => {
    const after = paint(bed(), "moss", { x: 0, z: 0, reach: 0.25, strength: 1, seconds: 1, level: 0 });
    const field = wear(after.trails);
    expect(field.at(0, 0)).toBeLessThan(0.12);
    expect(field.at(-0.5, 0)).toBeGreaterThan(3 * field.at(0, 0));
    const untouched = bed();
    expect(wipeTrails(untouched.trails, { x: 0, z: 0.8, reach: 0.2 })).toBe(untouched.trails);
  });

  it("comes back from a save and from a link as it was", () => {
    const state = { ...newJar("nearly-home", 7, 0), trails: [straightened(walked(3, 5 * DAY_MS)), straightened(walked(1, 9 * DAY_MS))], age: 9 * DAY_MS };
    const saved = deserialize(serialize(state), 0);
    expect(saved.ok && saved.state.trails).toEqual(state.trails);
    const sent = unpack(pack({ state, name: "", sent: 0 })!, 0);
    if (!sent.ok) throw new Error(sent.why);
    const { trails } = sent.gift.state;
    expect(trails.map(({ at }) => at)).toEqual([5 * DAY_MS, 9 * DAY_MS]);
    expect(wear(trails, 9 * DAY_MS).at(0.1, 0)).toBeCloseTo(wear(state.trails, 9 * DAY_MS).at(0.1, 0), 2);
  });

  it("is not in links from before there were any", () => {
    const old = unpack(OLD_LINK.trim(), 0);
    expect(old.ok && [old.gift.name, old.gift.state.trails, old.gift.state.hands.length]).toEqual(["Home", [], 2]);
  });
});
