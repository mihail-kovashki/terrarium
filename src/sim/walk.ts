import { groundHeight, LIFT_SIZE } from "./ground";
import { innerRadiusAt, JAR } from "./jar";
import type { Random } from "./random";
import { along, between, clamp, cross, dot, lerp, scale, subtract, unit } from "./shapes/kit";
import type { Vec3 } from "./shapes/shape";
import type { Surface } from "./surface";

/** A place on the ground, seen from above. */
export type Spot = readonly [x: number, z: number];

/** A round trip that a creature makes again and again, with rests on the way. */
export interface Walk {
  /** Evenly spaced points. The last one is followed by the first. */
  loop: readonly Spot[];
  /** When it reaches each point and when it goes on, in seconds from the start of the round. */
  arrives: readonly number[];
  leaves: readonly number[];
  /** How long one round takes. */
  round: number;
  /** How far into its round it is at the start of the day. */
  start: number;
}

/** A plant's foot, which walkers go around. */
export interface Foot {
  x: number;
  z: number;
  radius: number;
}

const FROM_GLASS = 0.09;
const wrap = (i: number, length: number) => ((i % length) + length) % length;

/** Points at even distances along a closed curve. */
export function evenly(curve: readonly Spot[], gap: number): Spot[] {
  const lengths = curve.map(([x, z], i) => {
    const [nx, nz] = curve[(i + 1) % curve.length]!;
    return Math.hypot(nx - x, nz - z);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const count = Math.max(Math.round(total / gap), 8);
  const points: Spot[] = [];
  let [i, passed] = [0, 0];
  for (let n = 0; n < count; n++) {
    const wanted = (n / count) * total;
    while (i < curve.length - 1 && passed + lengths[i]! < wanted) passed += lengths[i++]!;
    const t = clamp((wanted - passed) / (lengths[i]! || 1));
    const [a, b] = [curve[i]!, curve[(i + 1) % curve.length]!];
    points.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
  }
  return points;
}

/** The same loop, bent around the feet of plants and kept off the glass. It has as many points as before. */
export function detour(loop: readonly Spot[], feet: readonly Foot[]): Spot[] {
  const path = loop.map(([x, z]) => [x, z] as [number, number]);
  const n = path.length;
  for (const { x, z, radius } of feet) {
    const distances = path.map(([px, pz]) => Math.hypot(px - x, pz - z));
    const nearest = distances.indexOf(Math.min(...distances));
    if (distances[nearest]! >= radius) continue;
    // Everything passes on the side where the loop already is.
    const [before, after] = [path[wrap(nearest - 2, n)]!, path[wrap(nearest + 2, n)]!];
    const length = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
    const [tx, tz] = [(after[0] - before[0]) / length, (after[1] - before[1]) / length];
    const side = (path[nearest]![0] - x) * -tz + (path[nearest]![1] - z) * tx < 0 ? -1 : 1;
    for (const point of path) {
      const [dx, dz] = [point[0] - x, point[1] - z];
      const [onward, aside] = [dx * tx + dz * tz, dx * -tz + dz * tx];
      // Wider than the foot along the way, so that it bends out gently.
      const wide = radius * 1.8;
      if (Math.abs(onward) >= wide || Math.abs(aside) > radius) continue;
      const needed = radius * (1 - (onward / wide) ** 2) ** 1.5;
      if (aside * side >= needed) continue;
      point[0] += -tz * (needed * side - aside);
      point[1] += tx * (needed * side - aside);
    }
  }
  const inside = JAR.innerRadius - FROM_GLASS;
  for (const point of path) {
    const distance = Math.hypot(...point);
    if (distance > inside) [point[0], point[1]] = [(point[0] * inside) / distance, (point[1] * inside) / distance];
  }
  return path;
}

/** Lays a loop on the ground. Small bumps are evened out, because a body spans them. */
export function lay(surface: Surface, loop: readonly Spot[]): Vec3[] {
  const n = loop.length;
  const heights = loop.map(([x, z]) => groundHeight(surface, x, z));
  // The middle of three drops a lone stalk or blade.
  const calm = heights.map((height, i) => {
    const [a, b] = [heights[wrap(i - 1, n)]!, heights[wrap(i + 1, n)]!];
    return Math.max(Math.min(a, b), Math.min(Math.max(a, b), height));
  });
  return loop.map(([x, z], i) => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += calm[wrap(i + k, n)]!;
    return [x, sum / 5, z];
  });
}

export const onCushion = ({ cushions }: Surface, [x, z]: Spot): boolean => {
  const cell = (value: number) =>
    clamp(Math.round(((value + JAR.innerRadius) / (2 * JAR.innerRadius)) * (LIFT_SIZE - 1)), 0, LIFT_SIZE - 1);
  return cushions?.[cell(z) * LIFT_SIZE + cell(x)] === 1;
};

export interface Pace {
  /** Units a second. */
  speed: number;
  /** How far it goes before it rests. */
  stretch: readonly [number, number];
  /** How long it rests, in seconds. */
  rest: readonly [number, number];
}

/**
 * Times a round over the ground, so that going up a rock takes as long as it
 * should. It rests where it is best seen, because that is most of its day.
 */
export function timeWalk(loop: readonly Spot[], ground: readonly Vec3[], pace: Pace, open: (x: number, z: number) => number, random: Random): Walk {
  const arrives: number[] = [];
  const leaves: number[] = [];
  let time = 0;
  let left = between(random, ...pace.stretch);
  const seen = ground.map(([x, , z]) => open(x, z));
  const best = Math.max(...seen);
  ground.forEach((point, i) => {
    arrives.push(time);
    // It carries on a little if this is a poor place, but not for ever.
    if (left <= 0 && (seen[i]! >= best * 0.7 || left < -pace.stretch[1])) {
      time += between(random, ...pace.rest);
      left = between(random, ...pace.stretch);
    }
    leaves.push(time);
    const length = Math.hypot(...subtract(ground[(i + 1) % ground.length]!, point));
    time += length / pace.speed;
    left -= length;
  });
  return { loop, arrives, leaves, round: time, start: random() * time };
}

/** Where on its loop it is, as a number of points, and whether it is walking. `seconds` count from the start of the day. */
export function walkAt({ arrives, leaves, round, start }: Walk, seconds: number): { at: number; walking: boolean } {
  const time = wrap(start + seconds, round);
  let [low, high] = [0, arrives.length - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (arrives[middle]! <= time) low = middle;
    else high = middle - 1;
  }
  const leaving = leaves[low]!;
  if (time < leaving) return { at: low, walking: false };
  const next = arrives[low + 1] ?? round;
  return { at: low + clamp((time - leaving) / (next - leaving || 1)), walking: true };
}

export interface Stand {
  at: Vec3;
  forward: Vec3;
  up: Vec3;
}

/** How a body of this length stands at a point of its way: along the ground, whether level or up the side of a rock. */
export function standOn(surface: Surface, way: readonly Vec3[], at: number, length: number): Stand {
  const n = way.length;
  const base = Math.floor(at);
  const [from, to] = [way[wrap(base, n)]!, way[wrap(base + 1, n)]!];
  const middle = along(scale(from, 1 - (at - base)), to, at - base);
  /** The point half a body ahead or behind, measured along the ground. */
  const passed: Vec3[] = [middle];
  const reach = (step: 1 | -1): Vec3 => {
    let point = middle;
    let left = length / 2;
    for (let i = step === 1 ? base + 1 : base, tries = 0; tries < n; i += step, tries++) {
      const next = way[wrap(i, n)]!;
      const distance = Math.hypot(...subtract(next, point));
      if (distance >= left) return along(point, subtract(next, point), left / distance);
      left -= distance;
      point = next;
      passed.push(point);
    }
    return point;
  };
  const [front, back] = [reach(1), reach(-1)];
  const forward = unit(subtract(front, back));
  const flat = Math.hypot(forward[0], forward[2]);
  // Straight up a wall, level is taken from where it is heading on the ground.
  const heading: Vec3 =
    flat > 0.05
      ? [forward[0] / flat, 0, forward[2] / flat]
      : unit([to[0] - from[0], 0, to[2] - from[2]]);
  const aside: Vec3 = [-heading[2], 0, heading[0]];
  const width = length * 0.3;
  const height = (by: number) => groundHeight(surface, middle[0] + aside[0] * by, middle[2] + aside[2] * by);
  const tilt = clamp((height(width) - height(-width)) / (2 * width), -0.6, 0.6) * flat;
  const side = unit([aside[0], tilt, aside[2]]);
  const up = unit(cross(side, forward));
  // It lies on the line from front to back, or higher where the ground bulges up between them.
  const line = along(front, subtract(back, front), 0.5);
  const bulge = Math.max(0, ...passed.map((point) => dot(subtract(point, line), up)));
  return { at: along(line, up, bulge), forward, up };
}

/** Moves something out of the way of what is in the player's hand, without leaving the glass. */
export function stepAside([x, z]: Spot, hand: Foot): Spot {
  const [dx, dz] = [x - hand.x, z - hand.z];
  const distance = Math.hypot(dx, dz);
  if (distance >= hand.radius) return [x, z];
  const [ux, uz] = distance > 1e-4 ? [dx / distance, dz / distance] : [1, 0];
  const inside = JAR.innerRadius - FROM_GLASS;
  const moved = [hand.x + ux * hand.radius, hand.z + uz * hand.radius] as const;
  const out = Math.hypot(...moved);
  if (out <= inside) return moved;
  // Next to the glass there is only room to one side of the hand.
  const middle = Math.atan2(hand.z, hand.x);
  const reach = 2 * Math.asin(clamp(hand.radius / (2 * inside)));
  const turn = Math.sin(Math.atan2(z, x) - middle) < 0 ? -reach : reach;
  return [Math.cos(middle + turn) * inside, Math.sin(middle + turn) * inside];
}

export const insideAt = (height: number): number =>
  height >= JAR.rim ? innerRadiusAt(JAR.rim) : innerRadiusAt(Math.max(height, JAR.floor));
