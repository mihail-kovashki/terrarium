import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, between, clamp, cross, dot, GOLDEN, scale, sideOf, subtract, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

/** Thick leaves and other plump bodies, and the rosettes that dry-land plants make of them. */

/** Rings of points joined into one smooth closed surface, from the bottom up. A last ring of one point closes the top. */
export function skin(
  shape: ShapeBuilder,
  rings: readonly (readonly Vec3[])[],
  color: (ring: number, corner: number) => Vec3,
  soften: Vec3 = [0, 0, 0],
): void {
  let below: number[] = [];
  rings.forEach((ring, i) => {
    const [before, after] = [rings[Math.max(i - 1, 0)]!, rings[Math.min(i + 1, rings.length - 1)]!];
    const row = ring.map((at, s) => {
      const rise = subtract(after[s % after.length]!, before[s]!);
      const round = subtract(ring[(s + 1) % ring.length]!, ring[(s + ring.length - 1) % ring.length]!);
      const facing = ring.length === 1 ? facingOf(before) : cross(rise, round);
      return shape.vertex(at, add(unit(facing), soften), color(i, s));
    });
    for (let s = 0; s < below.length; s++) {
      const next = (s + 1) % below.length;
      if (row.length === 1) shape.triangle(below[s]!, row[0]!, below[next]!);
      else {
        shape.triangle(below[s]!, row[s]!, below[next]!);
        shape.triangle(below[next]!, row[s]!, row[next]!);
      }
    }
    below = row;
  });
}

/** Which way a ring looks, whether what closes it is a dome or a dip. */
const facingOf = (ring: readonly Vec3[]): Vec3 =>
  ring.map((at, s) => cross(ring[(s + 1) % ring.length]!, at)).reduce(add);

export interface Flesh {
  /** Half the width at each point from base to tip. */
  width(t: number): number;
  /** How far the upper and the lower side stand out from the middle. */
  over(t: number): number;
  under(t: number): number;
  /** How far the edges are raised, as a share of the width. */
  cup?: number;
  /** Colour at a point along it. Across goes from -1 to 1, and top is false for the lower side. */
  color(t: number, across: number, top: boolean): Vec3;
  /** Angles around it that get a corner. 0 and π are the edges, and π / 2 is the middle of the upper side. */
  corners: readonly number[];
  soften?: Vec3;
}

/** A plump leaf or pad around these points. `ts` says how far along each point is. */
export function flesh(shape: ShapeBuilder, path: readonly Vec3[], ts: readonly number[], side: Vec3, options: Flesh): void {
  const { width, over, under, cup = 0, color, corners, soften } = options;
  const rings = path.map((at, i) => {
    if (i === path.length - 1) return [at];
    const forward = unit(subtract(path[i + 1]!, path[Math.max(i - 1, 0)]!));
    const across = unit(along(side, forward, -dot(side, forward)));
    const face = cross(across, forward);
    const [w, up, down] = [width(ts[i]!), over(ts[i]!), under(ts[i]!)];
    return corners.map((angle) => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return along(along(at, across, c * w), face, s * (s > 0 ? up : down) + cup * w * c * c);
    });
  });
  skin(
    shape,
    rings,
    (i, s) => (i === path.length - 1 ? color(1, 0, true) : color(ts[i]!, Math.cos(corners[s]!), Math.sin(corners[s]!) > -0.01)),
    soften,
  );
}

export interface Rosette {
  /** Its middle on the ground, and where it faces. */
  at: Vec3;
  up?: Vec3;
  /** How many leaves it has so far. The youngest one is part grown, so this need not be whole. */
  leaves: number;
  /** How many it has when mature. */
  mature: number;
  /** Where the points along a leaf are, from 0 at its base to 1 at its tip. */
  ts: readonly number[];
  /** Everything below goes from 0 for a leaf just born in the middle to 1 for the oldest, outermost one. */
  length(age: number): number;
  /** How steeply a leaf rises, in radians from level, at a point along it. `out` is 1 for the outermost leaf at any time. */
  pitch(age: number, t: number, out: number): number;
  /** Where a leaf leaves the stem: how far from its middle, and how high. */
  stem(age: number): readonly [out: number, high: number];
  /** How the leaf looks. It is drawn along the given path. */
  leaf(leaf: { path: readonly Vec3[]; side: Vec3; age: number; length: number; random: Random }): void;
}

/**
 * Leaves around a very short stem. New ones are born in the middle and push
 * the older ones outwards, as in the real plant, so growth never jumps.
 */
export function rosette(seed: number, r: Rosette): void {
  const axis = unit(r.up ?? [0, 1, 0]);
  const right = sideOf(axis);
  const front = cross(right, axis);
  const turn = createRandom(seed)() * Math.PI * 2;
  const place = ([x, y, z]: Vec3): Vec3 => add(add(scale(right, x), scale(axis, y)), scale(front, z));
  for (let i = 0; i < r.leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const age = clamp((r.leaves - i) / r.mature);
    const heading = turn + i * GOLDEN + between(random, -0.13, 0.13);
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const length = r.length(age) * between(random, 0.92, 1.08);
    const lift = between(random, -0.07, 0.07);
    const [out, high] = r.stem(age);
    let at: Vec3 = [c * out, high, s * out];
    const path = [add(r.at, place(at))];
    for (let k = 1; k < r.ts.length; k++) {
      const [from, to] = [r.ts[k - 1]!, r.ts[k]!];
      const p = r.pitch(age, (from + to) / 2, (r.leaves - i) / r.leaves) + lift;
      at = along(at, [Math.cos(p) * c, Math.sin(p), Math.cos(p) * s], length * (to - from));
      path.push(add(r.at, place(at)));
    }
    r.leaf({ path, side: place([-s, 0, c]), age, length, random });
  }
}
