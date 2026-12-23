import { restingHeight, type Item, type ItemKind } from "./items";
import { JAR } from "./jar";
import type { Shape, Vec3 } from "./shapes/shape";
import { soilHeight, type Soil } from "./soil";

/**
 * What plants grow over: the soil, and the tops of the rocks and wood lying on
 * it. It always follows from where things are, so it is never saved.
 */
export interface Ground {
  soil: Soil;
  /** How far things rise above the soil, on a square grid over the jar. Absent when there are none. */
  lift?: Float32Array | undefined;
}

export const LIFT_SIZE = 121;
const HALF = JAR.innerRadius;
const CELL = (2 * HALF) / (LIFT_SIZE - 1);
/** Plants reach a steep side by climbing at most this steeply, because no plant clings to a wall. */
const CLIMB = 1.8;

/** How stiff things lie on a slope: how far out they touch the ground, and how much they lean with it. */
const STANCE: Partial<Record<ItemKind, { x: number; z: number; lean: number; sink: number }>> = {
  rock: { x: 0.2, z: 0.18, lean: 0.7, sink: 0.02 },
  wood: { x: 0.42, z: 0.08, lean: 1, sink: 0.015 },
};

/** How something stiff lies: its height, and which way its top points before it is turned. */
export interface Pose {
  y: number;
  up: Vec3;
}

export function restingPose(soil: Soil, item: Item): Pose {
  const stance = STANCE[item.kind];
  if (!stance) return { y: restingHeight(soil, item), up: [0, 1, 0] };
  const cos = Math.cos(item.turn);
  const sin = Math.sin(item.turn);
  const under = (x: number, z: number) =>
    soilHeight(
      soil,
      item.x + (x * cos + z * sin) * item.scale,
      item.z + (z * cos - x * sin) * item.scale,
    );
  const [right, left] = [under(stance.x, 0), under(-stance.x, 0)];
  const [front, back] = [under(0, stance.z), under(0, -stance.z)];
  const lean = stance.lean / (2 * item.scale);
  const x = ((left - right) / stance.x) * lean;
  const z = ((back - front) / stance.z) * lean;
  const length = Math.hypot(x, 1, z);
  const middle = (right + left + front + back) / 4;
  return {
    y: Math.max(restingHeight(soil, item), middle) - stance.sink * item.scale,
    up: [x / length, 1 / length, z / length],
  };
}

/** Something stiff and its shape. */
export interface Thing {
  item: Item;
  shape: Shape;
}

/** How the stiff things in a jar lie, on the soil and on each other. */
export interface Layout {
  poses: Map<number, Pose>;
  /** What plants grow over, with the steep sides filled in. */
  ground: Ground;
  /** The bare tops of everything, for one more thing to rest on. */
  tops: Ground;
}

/** Sets things down one after the other, each on the soil and on whatever came before it. */
export function layOut(soil: Soil, things: readonly Thing[]): Layout {
  const poses = new Map<number, Pose>();
  if (things.length === 0) return { poses, ground: { soil }, tops: { soil } };
  const lift = new Float32Array(LIFT_SIZE ** 2);
  const tops = { soil, lift };
  for (const thing of things) {
    const pose = settledPose(tops, thing);
    poses.set(thing.item.id, pose);
    raise(lift, soil, laid(thing.shape, thing.item, pose), thing.shape.indices);
  }
  const filled = lift.slice();
  slope(filled);
  return { poses, ground: { soil, lift: filled }, tops };
}

/** The furthest something leans when it rests on other things, in radians. */
const MOST_LEAN = 0.8;

/**
 * How a thing comes to rest. On bare soil it lies as the soil does. On other
 * things it tips to where its middle is lowest, without passing through them.
 */
export function settledPose(tops: Ground, { item, shape }: Thing): Pose {
  const onSoil = restingPose(tops.soil, item);
  const { lift } = tops;
  if (!lift) return onSoil;
  const points = underside(shape);
  const { x, z, turn, scale } = item;
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  const sink = (STANCE[item.kind]?.sink ?? 0) * scale;
  let touching = false;

  /** The height at which it first touches something, leaning this way. */
  const drop = ([ux, uy, uz]: Vec3) => {
    const k = 1 / (1 + uy);
    let y = -Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const [px, py, pz] = [points[i]!, points[i + 1]!, points[i + 2]!];
      const across = (ux * px + uz * pz) * k;
      const lx = px + ux * (py - across);
      const lz = pz + uz * (py - across);
      const [wx, wz] = [x + lx * cos + lz * sin, z + lz * cos - lx * sin];
      const soil = soilHeight(tops.soil, wx, wz);
      const raised = groundHeight(tops, wx, wz) - soil;
      if (raised > 0.001) touching = true;
      const height = (uy * py - ux * px - uz * pz) * scale;
      y = Math.max(y, (raised > sink ? soil + raised : soil - sink) - height);
    }
    return y;
  };

  const flat = onSoil.up;
  drop(flat);
  if (!touching) return onSoil;

  const middle = shapeMiddle(points) * scale;
  const pose = (a: number, b: number): Pose & { middle: number } => {
    const lean = Math.hypot(a, b);
    const across = lean < 1e-9 ? 0 : Math.sin(lean) / lean;
    const up: Vec3 = [a * across, Math.cos(lean), b * across];
    const y = drop(up);
    return { y, up, middle: y + up[1] * middle };
  };
  const start = Math.acos(flat[1]);
  const each = start < 1e-9 ? 0 : start / Math.sin(start);
  let [a, b] = [flat[0] * each, flat[2] * each];
  let best = pose(a, b);
  for (let step = 0.16; step > 0.004; step /= 2) {
    for (let tries = 0, moved = true; moved && tries < 8; tries++) {
      moved = false;
      for (const [da, db] of [[step, 0], [-step, 0], [0, step], [0, -step]] as const) {
        if (Math.hypot(a + da, b + db) > MOST_LEAN) continue;
        const next = pose(a + da, b + db);
        if (next.middle >= best.middle - 1e-5) continue;
        [a, b, best, moved] = [a + da, b + db, next, true];
      }
    }
  }
  return { y: best.y, up: best.up };
}

const undersides = new WeakMap<Shape, Float32Array>();

/** The points a shape can stand on: the lowest of it in each small square, seen from below. */
function underside(shape: Shape): Float32Array {
  const known = undersides.get(shape);
  if (known) return known;
  const lowest = new Map<string, number>();
  const { positions } = shape;
  for (let i = 0; i < positions.length; i += 3) {
    const square = `${Math.round(positions[i]! / 0.045)},${Math.round(positions[i + 2]! / 0.045)}`;
    const other = lowest.get(square);
    if (other === undefined || positions[i + 1]! < positions[other + 1]!) lowest.set(square, i);
  }
  const points = new Float32Array(lowest.size * 3);
  [...lowest.values()].forEach((i, at) => points.set(positions.subarray(i, i + 3), at * 3));
  undersides.set(shape, points);
  return points;
}

/** Roughly how high the middle of a thing is above its foot. */
function shapeMiddle(points: Float32Array): number {
  let highest = 0;
  for (let i = 1; i < points.length; i += 3) highest = Math.max(highest, points[i]!);
  return highest;
}

export function groundHeight({ soil, lift }: Ground, x: number, z: number): number {
  const height = soilHeight(soil, x, z);
  if (!lift) return height;
  const last = LIFT_SIZE - 1.001;
  const column = Math.min(Math.max((x + HALF) / CELL, 0), last);
  const row = Math.min(Math.max((z + HALF) / CELL, 0), last);
  const c = Math.floor(column);
  const r = Math.floor(row);
  const [u, v] = [column - c, row - r];
  const at = r * LIFT_SIZE + c;
  return (
    height +
    (lift[at]! * (1 - u) + lift[at + 1]! * u) * (1 - v) +
    (lift[at + LIFT_SIZE]! * (1 - u) + lift[at + LIFT_SIZE + 1]! * u) * v
  );
}

/** Whether the ground within `reach` of a spot is the same in both. */
export function sameGround(a: Ground, b: Ground, x: number, z: number, reach: number): boolean {
  if (a === b) return true;
  if (a.soil !== b.soil) return false;
  if (a.lift === b.lift) return true;
  const index = (value: number) => Math.min(Math.max(value, 0), LIFT_SIZE - 1);
  const [left, right] = [index(Math.floor((x - reach + HALF) / CELL)), index(Math.ceil((x + reach + HALF) / CELL))];
  const [back, front] = [index(Math.floor((z - reach + HALF) / CELL)), index(Math.ceil((z + reach + HALF) / CELL))];
  for (let row = back; row <= front; row++) {
    for (let at = row * LIFT_SIZE + left; at <= row * LIFT_SIZE + right; at++) {
      if ((a.lift?.[at] ?? 0) !== (b.lift?.[at] ?? 0)) return false;
    }
  }
  return true;
}

/** A shape's points where they are in the jar: leaned, turned, sized and set down. */
function laid({ positions }: Shape, { x, z, turn, scale }: Item, { y, up }: Pose): Float32Array {
  const placed = new Float32Array(positions.length);
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  const [ux, uy, uz] = up;
  const k = 1 / (1 + uy);
  for (let i = 0; i < positions.length; i += 3) {
    const [px, py, pz] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
    // The shortest turn that takes straight up to `up`.
    const across = (ux * px + uz * pz) * k;
    const lx = px + ux * (py - across);
    const ly = uy * py - ux * px - uz * pz;
    const lz = pz + uz * (py - across);
    placed[i] = x + lx * cos + lz * sin;
    placed[i + 1] = y + ly * scale;
    placed[i + 2] = z + lz * cos - lx * sin;
  }
  return placed;
}

/** Raises the grid to the top of a shape, triangle by triangle. */
function raise(lift: Float32Array, soil: Soil, points: Float32Array, indices: Uint32Array): void {
  const column = (at: number) => (points[at * 3]! + HALF) / CELL;
  const row = (at: number) => (points[at * 3 + 2]! + HALF) / CELL;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    const [ax, bx, cx] = [column(a), column(b), column(c)];
    const [az, bz, cz] = [row(a), row(b), row(c)];
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-9) continue;
    const right = Math.min(Math.floor(Math.max(ax, bx, cx)), LIFT_SIZE - 1);
    const front = Math.min(Math.floor(Math.max(az, bz, cz)), LIFT_SIZE - 1);
    for (let r = Math.max(Math.ceil(Math.min(az, bz, cz)), 0); r <= front; r++) {
      for (let q = Math.max(Math.ceil(Math.min(ax, bx, cx)), 0); q <= right; q++) {
        const v = ((q - ax) * (cz - az) - (cx - ax) * (r - az)) / area;
        const w = ((bx - ax) * (r - az) - (q - ax) * (bz - az)) / area;
        if (v < -1e-6 || w < -1e-6 || v + w > 1 + 1e-6) continue;
        const top =
          points[a * 3 + 1]! * (1 - v - w) + points[b * 3 + 1]! * v + points[c * 3 + 1]! * w;
        const at = r * LIFT_SIZE + q;
        lift[at] = Math.max(lift[at]!, top - soilHeight(soil, q * CELL - HALF, r * CELL - HALF));
      }
    }
  }
}

/** Fills in the foot of every steep side, sweeping once each way. */
function slope(lift: Float32Array): void {
  const near = CLIMB * CELL;
  const far = near * Math.SQRT2;
  const sweep = (step: 1 | -1) => {
    const start = step === 1 ? 0 : LIFT_SIZE - 1;
    const inside = (i: number) => i >= 0 && i < LIFT_SIZE;
    for (let r = start; inside(r); r += step) {
      for (let c = start; inside(c); c += step) {
        const from = (dr: number, dc: number, drop: number) =>
          inside(r + dr) && inside(c + dc) ? lift[(r + dr) * LIFT_SIZE + c + dc]! - drop : 0;
        const at = r * LIFT_SIZE + c;
        lift[at] = Math.max(
          lift[at]!,
          from(0, -step, near),
          from(-step, 0, near),
          from(-step, -step, far),
          from(-step, step, far),
        );
      }
    }
  };
  sweep(1);
  sweep(-1);
}
