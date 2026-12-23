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

/** The ground made by the soil and the stiff things on it, each given with its shape. */
export function createGround(soil: Soil, things: readonly { item: Item; shape: Shape }[]): Ground {
  if (things.length === 0) return { soil };
  const lift = new Float32Array(LIFT_SIZE ** 2);
  for (const { item, shape } of things) raise(lift, soil, laid(shape, item, restingPose(soil, item)), shape.indices);
  slope(lift);
  return { soil, lift };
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
