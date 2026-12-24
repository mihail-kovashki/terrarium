import type { Random } from "../random";
import type { Shape, ShapeBuilder, Vec3 } from "./shape";
export { clamp, ease, lerp } from "../math";

/** Arithmetic and building blocks that plants share. Everything here gives the same result for the same input. */

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by];
/** a, moved by b times s. */
export const along = (a: Vec3, b: Vec3, s: number): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const unit = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));

export const between = (random: Random, low: number, high: number): number => low + (high - low) * random();
/** Turns a heading towards another by a share of the way. */
export const towards = (from: number, to: number, share: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
/** Turning by this much each time spreads leaves without ever lining them up. */
export const GOLDEN = 2.399963;

/** A direction across `forward`, as level as it can be. */
export function sideOf(forward: Vec3, fallback: Vec3 = [1, 0, 0]): Vec3 {
  const level = cross(forward, [0, 1, 0]);
  return Math.hypot(...level) < 1e-4 ? fallback : unit(level);
}

interface TubeOptions {
  radius(t: number, i: number): number;
  /** `angle` goes around the stem. */
  color(t: number, i: number, angle: number): Vec3;
  sides?: number;
  glow?: number;
}

/** A round stem through these points. The ends are open, so sink one and taper or cover the other. */
export function tube(shape: ShapeBuilder, path: readonly Vec3[], { radius, color, sides = 5, glow = 0 }: TubeOptions): void {
  let side: Vec3 | undefined;
  let below: number[] = [];
  path.forEach((at, i) => {
    const forward = unit(subtract(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
    // Carried along from ring to ring, so that the tube never twists.
    const kept: Vec3 = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    side = kept;
    const up = cross(kept, forward);
    const t = path.length > 1 ? i / (path.length - 1) : 0;
    const r = radius(t, i);
    const ring = Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2;
      const out = add(scale(kept, Math.cos(angle)), scale(up, Math.sin(angle)));
      return shape.vertex(along(at, out, r), out, color(t, i, angle), glow);
    });
    for (let s = 0; s < below.length; s++) {
      const next = (s + 1) % sides;
      shape.triangle(below[s]!, ring[s]!, below[next]!);
      shape.triangle(below[next]!, ring[s]!, ring[next]!);
    }
    below = ring;
  });
}

interface BladeOptions {
  /** Half the width at each point from base to tip. */
  width(t: number): number;
  color(t: number, edge: number): Vec3;
  /** Which way is across the blade. Level when left out. */
  side?: Vec3;
  /** How far the edges are raised above the middle, as a share of the width. Negative folds them down. */
  fold?: number;
  /** Added to every normal, to shade a cluster softly as one. */
  soften?: Vec3;
  glow?: number;
}

/**
 * A flat leaf or petal along these points, with a crease down the middle. It is
 * one sheet, seen from both sides. Wrap it in `shape.leaf` so that it tilts as
 * a whole on uneven ground.
 */
export function blade(shape: ShapeBuilder, path: readonly Vec3[], options: BladeOptions): void {
  const { width, color, side, fold = 0, soften = [0, 0, 0], glow = 0 } = options;
  let below: number[] = [];
  path.forEach((at, i) => {
    const t = i / (path.length - 1);
    const forward = unit(subtract(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
    const across = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    const face = cross(across, forward);
    const w = width(t);
    const point = (edge: number) => {
      const out = along(scale(across, edge * w), face, Math.abs(edge) * w * fold);
      const normal = add(along(face, across, -edge * fold), soften);
      return shape.vertex(add(at, out), normal, color(t, edge), glow);
    };
    const row = i === path.length - 1 ? [point(0)] : [point(-1), point(0), point(1)];
    if (below.length === 3 && row.length === 3) {
      for (const [a, b] of [[0, 1], [1, 2]] as const) {
        shape.triangle(below[a]!, below[b]!, row[a]!);
        shape.triangle(below[b]!, row[b]!, row[a]!);
      }
    } else if (below.length === 3) {
      shape.triangle(below[0]!, below[1]!, row[0]!);
      shape.triangle(below[1]!, below[2]!, row[0]!);
    }
    below = row;
  });
}

interface LatheOptions {
  color(t: number, angle: number): Vec3;
  sides?: number;
  /** Changes the radius around the axis, for ribs and lumps. 1 leaves it round. */
  shape?(angle: number, t: number): number;
  /** Where its axis points. Straight up when left out. */
  up?: Vec3;
  glow?(t: number): number;
}

/** A body turned on an axis, such as a cap, a bud, a berry or a cactus. The profile runs from the bottom to the top. */
export function lathe(
  shape: ShapeBuilder,
  at: Vec3,
  profile: readonly (readonly [radius: number, height: number])[],
  { color, sides = 8, shape: ribs = () => 1, up = [0, 1, 0], glow = () => 0 }: LatheOptions,
): void {
  const axis = unit(up);
  const right = sideOf(axis);
  const front = cross(right, axis);
  const point = (i: number, angle: number): Vec3 => {
    const [radius, height] = profile[i]!;
    const r = radius * ribs(angle, i / (profile.length - 1));
    return along(along(along(at, right, Math.cos(angle) * r), front, Math.sin(angle) * r), axis, height);
  };
  let below: number[] = [];
  profile.forEach((_, i) => {
    const t = i / (profile.length - 1);
    const row = Array.from({ length: sides }, (_unused, s) => {
      const angle = (s / sides) * Math.PI * 2;
      const step = 0.02;
      const round = subtract(point(i, angle + step), point(i, angle - step));
      const rise = subtract(point(Math.min(i + 1, profile.length - 1), angle), point(Math.max(i - 1, 0), angle));
      const normal = cross(rise, round);
      // At a pole there is no way round, so it faces along the axis.
      const facing = Math.hypot(...normal) > 1e-9 ? normal : scale(axis, t > 0.5 ? 1 : -1);
      return shape.vertex(point(i, angle), facing, color(t, angle), glow(t));
    });
    for (let s = 0; s < below.length; s++) {
      const next = (s + 1) % sides;
      shape.triangle(below[s]!, row[s]!, below[next]!);
      shape.triangle(below[next]!, row[s]!, row[next]!);
    }
    below = row;
  });
}

/** A smooth path from a start, bending as it goes. Angles are in radians: heading around the axis, pitch up from level. */
export function bend(
  start: Vec3,
  steps: number,
  length: number,
  heading: (t: number) => number,
  pitch: (t: number) => number,
): Vec3[] {
  const path: Vec3[] = [start];
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const [h, p] = [heading(t), pitch(t)];
    path.push(along(path[i]!, [Math.cos(p) * Math.cos(h), Math.sin(p), Math.cos(p) * Math.sin(h)], length / steps));
  }
  return path;
}

/**
 * A curved sheet, given as points row by row. It is shaded by how its faces really lie, so
 * it can have folds and ledges that no formula knows the slope of.
 */
export function skin(shape: ShapeBuilder, rows: number, columns: number, place: (row: number, column: number) => Vec3, color: (row: number, column: number, at: Vec3) => Vec3, glow: (row: number, column: number) => number = () => 0): void {
  const at = Array.from({ length: rows * columns }, (_, i) => place(Math.floor(i / columns), i % columns));
  const normals = at.map((): [number, number, number] => [0, 0, 0]);
  const face = (a: number, b: number, c: number) => {
    const normal = cross(subtract(at[b]!, at[a]!), subtract(at[c]!, at[a]!));
    for (const corner of [a, b, c]) for (const k of [0, 1, 2] as const) normals[corner]![k] += normal[k];
  };
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column;
      face(a, a + 1, a + columns);
      face(a + 1, a + columns + 1, a + columns);
    }
  }
  const vertices = at.map((point, i) => {
    const [row, column] = [Math.floor(i / columns), i % columns];
    return shape.vertex(point, Math.hypot(...normals[i]!) > 0 ? normals[i]! : [0, 1, 0], color(row, column, point), glow(row, column));
  });
  shape.grid(vertices, columns);
}

/** Adds a shape that is made already, each point where `place` puts it. Its leaves stay attached where they were. */
export function join(shape: ShapeBuilder, { positions, normals, colors, indices, anchors }: Shape, place: (at: Vec3) => Vec3, turn: (normal: Vec3) => Vec3 = (normal) => normal): void {
  const three = (from: ArrayLike<number>, i: number): Vec3 => [from[i * 3]!, from[i * 3 + 1]!, from[i * 3 + 2]!];
  const vertices = Array.from({ length: positions.length / 3 }, (_, i) => {
    let made = 0;
    const add = () => void (made = shape.vertex(place(three(positions, i)), turn(three(normals, i)), three(colors, i)));
    if (anchors && !Number.isNaN(anchors[i * 3]!)) shape.leaf(place(three(anchors, i)), add);
    else add();
    return made;
  });
  for (let i = 0; i < indices.length; i += 3) shape.triangle(vertices[indices[i]!]!, vertices[indices[i + 1]!]!, vertices[indices[i + 2]!]!);
}
