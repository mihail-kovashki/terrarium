import { describe, expect, it } from "vitest";
import { DAY_MS, MATURE_MS } from "../src/sim/growth";
import { nextItem, placeItem } from "../src/sim/items";
import { pack, unpack } from "../src/sim/parcel";
import { deserialize, serialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { boundsOf } from "../src/sim/shapes/cut";
import { fitPlant, standsLike } from "../src/sim/shapes/fit";
import type { Shape } from "../src/sim/shapes/shape";
import { hangingOf, missing, MOST_SNIPS, snipAt, snipPlant, stillShort, withSnip, type Snip } from "../src/sim/shapes/snip";
import { SPECIES } from "../src/sim/species";
import { createJar } from "../src/sim/state";
import { whatChanged } from "../src/sim/whatChanged";
import OLD_LINK from "./saves/parcel-c.txt?raw";

const grown = (kind: string, seed = 5) => itemShape(kind, seed, MATURE_MS);
const corners = ({ positions }: Shape) => positions.length / 3;
const gone = (shape: Shape, snips: readonly Snip[], age = 0) => {
  const end = missing(shape, snips, age);
  return end ? [...end.subarray(0, corners(shape))].filter((at) => at >= 0).length : 0;
};
/** The longest side of any triangle. */
const longest = ({ positions, indices }: Shape) => {
  let most = 0;
  for (let i = 0; i < indices.length; i++) {
    const [a, b] = [indices[i]! * 3, indices[i % 3 === 2 ? i - 2 : i + 1]! * 3];
    most = Math.max(most, Math.hypot(positions[a]! - positions[b]!, positions[a + 1]! - positions[b + 1]!, positions[a + 2]! - positions[b + 2]!));
  }
  return most;
};
/** Clips a plant at places all over it, as a hand that strokes over it would. */
const clipped = (shape: Shape, times: number): Snip[] => {
  let snips: Snip[] = [];
  for (let i = 0; i < times; i++) {
    const snip = snipAt(shape, Math.floor(((i + 0.5) / times) * corners(shape)), 0);
    if (snip) snips = withSnip(snips, snip);
  }
  return snips;
};

/** These are one thick cushion or ball. */
const SOLID = ["brain-coral"];

describe.each([...SPECIES.keys()].filter((kind) => !SOLID.includes(kind)))("scissors at a %s", (kind) => {
  const shape = grown(kind);

  it("cut something off, and never stretch what is left", () => {
    const snips = clipped(shape, 12);
    expect(snips.length).toBeGreaterThan(0);
    const after = snipPlant(shape, snips, 0);
    expect(after.positions).toHaveLength(shape.positions.length);
    expect(after.positions.every(Number.isFinite)).toBe(true);
    expect(gone(shape, snips)).toBeGreaterThan(0);
    const { high, wide } = boundsOf(shape);
    expect(longest(after)).toBeLessThan(longest(shape) + Math.max(high, wide) * 0.12);
  });

  it("let it grow back to what it was", () => {
    const snips = clipped(shape, 6);
    const left = [0, 3, 8, 20, 60].map((days) => gone(shape, snips, days * DAY_MS));
    expect([...left].sort((a, b) => b - a)).toEqual(left);
    expect(left.at(-1)).toBe(0);
    expect(snipPlant(shape, snips, 60 * DAY_MS)).toBe(shape);
  });
});

it("takes the tip of a frond when it is cut near the tip, and most of it near the ground", () => {
  const fern = grown("fern");
  const { way, points } = hangingOf(fern);
  // Along the longest frond, which is a part of its own.
  const tip = [...way.subarray(0, corners(fern))].reduce((best, value, i, all) => (value > all[best]! ? i : best), 0);
  const hanging = hangingOf(fern);
  const stem: number[] = [];
  for (let at = tip; at >= 0; at = hanging.to[at]!) if (at < corners(fern) && hanging.part[at] !== hanging.part[tip]) stem.push(at);
  const [high, low] = [stem[1]!, stem.at(-3)!];
  expect(points[high * 3 + 1]).toBeGreaterThan(points[low * 3 + 1]!);
  const take = (corner: number) => gone(fern, [snipAt(fern, corner, 0)!]);
  expect(take(high)).toBeLessThan(take(low) / 2);
});

it("never fells a whole tree with one snip", () => {
  for (const kind of ["maple", "pine", "apple", "birch"]) {
    const tree = grown(kind);
    for (let i = 0; i < 60; i++) {
      const snip = snipAt(tree, Math.floor((i / 60) * corners(tree)), 0);
      if (snip) expect(gone(tree, [snip])).toBeLessThan(corners(tree) * 0.6);
    }
  }
});

it("takes a few leaves from a tree when one points at a leaf, and a limb when one points at the limb", () => {
  const maple = grown("maple");
  const { part, parts } = hangingOf(maple);
  const holds = new Set(parts.map(({ on }) => part[on]));
  const shareOf = (points: Uint32Array) => {
    const snip = snipAt(maple, [...points].find((i) => i < corners(maple))!, 0);
    return snip ? gone(maple, [snip]) / corners(maple) : 0;
  };
  const leaves = parts.filter(({ points }) => !holds.has(part[points[0]!]));
  const limbs = parts.filter(({ points }) => holds.has(part[points[0]!]));
  expect(Math.max(...leaves.filter((_, i) => i % 9 === 0).map(({ points }) => shareOf(points)))).toBeLessThan(0.05);
  expect(Math.max(...limbs.map(({ points }) => shareOf(points)))).toBeGreaterThan(0.08);
}, 60_000);

it("leaves a plant standing as it stood, also on a slope", () => {
  const maple = grown("maple");
  const { soil } = createJar(1, 0);
  const slope = { soil: { ...soil, heights: soil.heights.map((_, i) => 0.6 + (i % soil.vessel.grid.columns) * 0.01) } };
  const place = { x: 0, z: 0, turn: 0, scale: 1, tilt: null, lift: 0 };
  const cut = snipPlant(maple, clipped(maple, 30), 0);
  standsLike(cut, maple);
  const [before, after] = [fitPlant(maple, place, slope).positions, fitPlant(cut, place, slope).positions];
  // Whatever was not cut is where it was.
  let kept = 0;
  for (let i = 0; i < before.length; i += 3) {
    if (cut.positions[i] !== maple.positions[i] || cut.positions[i + 1] !== maple.positions[i + 1]) continue;
    kept++;
    expect(Math.abs(after[i]! - before[i]!)).toBeLessThan(1e-5);
  }
  expect(kept).toBeGreaterThan(1000);
});

/** For each leaf or stem that is still drawn, how far it is from the nearest other one, in parts of the plant. */
function apart(shape: Shape, snips: readonly Snip[]): number[] {
  const { part, parts, size } = hangingOf(shape);
  const end = missing(shape, snips, 0);
  const at = snipPlant(shape, snips, 0).positions.map((value) => value / size);
  const isGone = (i: number) => !!end && end[i]! >= 0;
  const cells = new Map<number, [number, number][]>();
  const cellOf = (x: number, y: number, z: number) => (Math.floor(x / 0.05) + 50) * 10_000 + (Math.floor(y / 0.05) + 50) * 100 + Math.floor(z / 0.05) + 50;
  const along = ([a, b]: readonly [number, number], t: number) => [0, 1, 2].map((axis) => at[a * 3 + axis]! * (1 - t) + at[b * 3 + axis]! * t) as [number, number, number];
  for (let i = 0; i < shape.indices.length; i++) {
    const edge: [number, number] = [shape.indices[i]!, shape.indices[i % 3 === 2 ? i - 2 : i + 1]!];
    if (edge.every(isGone)) continue;
    const names = new Set(Array.from({ length: 13 }, (_, k) => cellOf(...along(edge, k / 12))));
    for (const name of names) cells.set(name, [...(cells.get(name) ?? []), edge]);
  }
  return parts.flatMap(({ points }) => {
    const left = [...points].filter((i) => i < corners(shape) && !isGone(i));
    if (left.length === 0) return [];
    let least = 1;
    for (const i of left) {
      const [x, y, z] = along([i, i], 0);
      for (const dx of [-0.05, 0, 0.05]) for (const dy of [-0.05, 0, 0.05]) for (const dz of [-0.05, 0, 0.05]) {
        for (const edge of cells.get(cellOf(x + dx, y + dy, z + dz)) ?? []) {
          if (part[edge[0]] === part[i]) continue;
          for (let k = 0; k <= 8; k++) {
            const [a, b, c] = along(edge, k / 8);
            least = Math.min(least, Math.hypot(a - x, b - y, c - z));
          }
        }
      }
    }
    return [least];
  });
}

it.each(["maple", "apple", "mangrove", "cherry"])("leaves nothing of a %s in the air", (kind) => {
  const tree = grown(kind);
  const { points } = hangingOf(tree);
  let snips: Snip[] = [];
  // All over the crown, but the same each time.
  for (let i = 0, corner = 0; i < 200 && snips.length < 24; i++) {
    corner = (corner + 7919) % corners(tree);
    const snip = points[corner * 3 + 1]! > 0.6 ? snipAt(tree, corner, 0) : undefined;
    if (snip) snips = withSnip(snips, snip);
  }
  expect(snips).toHaveLength(24);
  expect(gone(tree, snips)).toBeGreaterThan(corners(tree) * 0.1);
  expect(apart(tree, snips).filter((far) => far > 0.03)).toEqual([]);
}, 60_000);

it("works out the same for a plant that only got larger", () => {
  const [young, old] = [grown("fern"), itemShape("fern", 5, MATURE_MS * 3)];
  const snip = snipAt(young, 900, 0)!;
  const before = hangingOf(young);
  const now = Math.abs(gone(old, [snip]) - gone(young, [snip]));
  expect(now).toBeLessThan(corners(young) * 0.1);
  if (corners(old) === corners(young)) expect(hangingOf({ ...old, positions: old.positions.slice() }, before).way).toBe(before.way);
});

it("keeps only so many snips, and forgets those that have grown back", () => {
  const snip = (days: number): Snip => ({ at: [0, 0.5, 0], wide: 0.03, age: days * DAY_MS });
  expect(withSnip([snip(0)], snip(100))).toEqual([snip(100)]);
  const many = Array.from({ length: 60 }, (_, i) => snip(i / 100)).reduce(withSnip, [] as Snip[]);
  expect(many).toHaveLength(MOST_SNIPS);
  expect(many.at(-1)).toEqual(snip(0.59));
  expect(stillShort(snip(0), DAY_MS)).toBe(true);
});

describe("a jar with a plant that was cut", () => {
  const state = createJar(1, 0);
  placeItem(state, { ...nextItem(state, "fern"), age: 30 * DAY_MS, snips: [{ at: [0.124, 0.64, -0.2], wide: 0.032, age: 30 * DAY_MS }] });

  it("is saved with it, and an older one has none", () => {
    const text = serialize(state);
    expect(deserialize(text, 0)).toEqual({ ok: true, state });
    const old = JSON.parse(text);
    delete old.items[0].snips;
    expect(deserialize(JSON.stringify({ ...old, version: 24 }), 0)).toEqual({ ok: true, state: { ...state, items: [{ ...state.items[0], snips: [] }] } });
  });

  it("goes along in a link, and older links still open", () => {
    const hand = { mark: 1, name: "", words: "" };
    const got = unpack(pack({ name: "", state: { ...state, hands: [hand] }, sent: 0 })!, 0);
    if (!got.ok) throw new Error(got.why);
    const [snip] = got.gift.state.items[0]!.snips;
    expect(snip!.age).toBe(30 * DAY_MS);
    snip!.at.forEach((value, i) => expect(value).toBeCloseTo(state.items[0]!.snips[0]!.at[i]!, 2));
    // Nothing seems to have changed on the way.
    expect(whatChanged({ ...state, hands: [hand] }, got.gift.state).cut).toBe(false);
    const old = unpack(OLD_LINK.trim(), 0);
    expect(old.ok && [old.gift.name, old.gift.state.trails.length, old.gift.state.items.length, old.gift.state.items.every(({ snips }) => snips.length === 0)]).toEqual(["Home", 1, 6, true]);
  });

  it("is seen to have changed when it comes back cut", () => {
    const uncut = { ...state, items: state.items.map((item) => ({ ...item, snips: [] })) };
    expect(whatChanged(uncut, state).cut).toBe(true);
  });
});
