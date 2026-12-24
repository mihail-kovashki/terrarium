import type { ItemKind } from "../items";
import type { Random } from "../random";
import { along, bend, between, blade, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "./kit";
import { linear, mix, noise, type Shape, type ShapeBuilder, type Vec3 } from "./shape";

/**
 * The buds of the flowers that come up by themselves. Each looks like what it
 * will be: daisies fold their petals over the middle, a crocus comes out of a
 * paper sheath, a poppy hangs its hairy head, and thrift holds a tight button.
 * `young` gives the plant's own first leaves.
 */
export interface Coming {
  random: Random;
  petals: Vec3;
  part: number;
  young(growth: number): Shape;
}
type Bud = (shape: ShapeBuilder, coming: Coming) => void;
export const FLOWER_BUDS: Partial<Record<ItemKind, Bud>> = { "meadow-daisy": daisy, crocus, poppy, thrift };

/** Where a bud sits on its stalk: the end, which way that points, and two ways across. */
interface Seat {
  at: Vec3;
  up: Vec3;
  side: Vec3;
  front: Vec3;
}

function seatOf(path: readonly Vec3[]): Seat {
  const up = unit(subtract(path.at(-1)!, path.at(-2)!));
  const side = sideOf(up);
  return { at: path.at(-1)!, up, side, front: cross(side, up) };
}

/** A place around a bud, so far out and so high. */
const around = ({ at, up, side, front }: Seat, angle: number, out: number, high: number): Vec3 =>
  along(along(along(at, side, Math.cos(angle) * out), front, Math.sin(angle) * out), up, high);

/** Adds a shape that is made already, smaller, with its leaves still attached where they were. */
function join(shape: ShapeBuilder, { positions, normals, colors, indices, anchors }: Shape, size: number): void {
  const three = (from: ArrayLike<number>, i: number): Vec3 => [from[i * 3]!, from[i * 3 + 1]!, from[i * 3 + 2]!];
  const vertices = Array.from({ length: positions.length / 3 }, (_, i) => {
    let made = 0;
    const add = () => void (made = shape.vertex(scale(three(positions, i), size), three(normals, i), three(colors, i)));
    if (anchors && !Number.isNaN(anchors[i * 3]!)) shape.leaf(scale(three(anchors, i), size), add);
    else add();
    return made;
  });
  for (let i = 0; i < indices.length; i += 3) shape.triangle(vertices[indices[i]!]!, vertices[indices[i + 1]!]!, vertices[indices[i + 2]!]!);
}

/** Petals that lie over a bud from its rim, each a little bowl. `lean` says how far each point of them is out, and how high. */
function wrap(shape: ShapeBuilder, seat: Seat, count: number, turn: number, wide: number, lean: (t: number, i: number) => readonly [out: number, high: number], color: (t: number, edge: number, i: number) => Vec3, taper = (t: number) => Math.sin(Math.PI * Math.min(0.2 + t * 0.78, 1)) ** 0.6): void {
  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * Math.PI * 2;
    const across = unit(subtract(around(seat, angle + 0.1, 1, 0), around(seat, angle - 0.1, 1, 0)));
    const path = Array.from({ length: 7 }, (_, k) => around(seat, angle, ...lean(k / 6, i)));
    blade(shape, path, { width: (t) => wide * taper(t), side: across, fold: 0.22, color: (t, edge) => color(t, edge, i) });
  }
}

function daisy(shape: ShapeBuilder, { random, petals, part }: Coming): void {
  const [deep, leaf, fresh, stalk] = ["#3f5733", "#6a8a4a", "#a3b973", "#83995c"].map(linear) as [Vec3, Vec3, Vec3, Vec3];
  const turn = random() * 7;
  // A flat rosette of spoons with a few teeth.
  for (let i = 0; i < 13; i++) {
    const heading = turn + i * GOLDEN;
    const long = lerp(0.07, 0.035, i / 12) * between(random, 0.85, 1.15);
    const pitch = lerp(0.35, 1.15, i / 12);
    shape.leaf([0, 0, 0], () =>
      blade(shape, bend([Math.cos(heading) * 0.006, -0.004, Math.sin(heading) * 0.006], 14, long, () => heading, (t) => pitch - 0.7 * t), {
        width: (t) => long * (0.04 + 0.17 * ease(0.2, 0.65, t)) * Math.sqrt(1 - ease(0.66, 1.03, t)) * (Math.round(t * 14) % 2 ? 1.1 : 0.94),
        fold: 0.28,
        color: (t, edge) => mix(mix(deep, leaf, 0.35 + t * 0.5 + Math.abs(edge) * 0.2), fresh, edge === 0 ? 0.5 : 0.25 * t),
      }));
  }
  for (const [i, size] of [1, 0.62].entries()) {
    const heading = turn + 1 + i * 2.6;
    const stem = bend([Math.cos(heading) * 0.004, -0.004, Math.sin(heading) * 0.004], 9, lerp(0.07, 0.115, part) * (i ? 0.5 : 1), () => heading, (t) => 1.4 - (i ? 0.5 : 0.12) + 0.2 * t);
    tube(shape, stem, { sides: 8, radius: (t) => size * lerp(0.0036, 0.003, t), color: (t, _, angle) => mix(mix(deep, stalk, 0.4 + 0.6 * t), fresh, 0.25 * Math.cos(angle * 4)) });
    const seat = seatOf(stem);
    const wide = size * lerp(0.0135, 0.017, part);
    const loose = part * (i ? 0.3 : 1);
    lathe(shape, along(seat.at, seat.up, -wide * 0.3), [[0.2, 0], [0.85, 0.2], [1, 0.55], [0.92, 0.85], [0.5, 1.05], [0, 1.1]].map(([r, h]) => [r! * wide, h! * wide] as const), { sides: 16, up: seat.up, color: (t) => mix(deep, linear("#d8b14a"), ease(0.6, 0.9, t)) });
    // Green scales in rows, each with a dark dry edge.
    for (const [row, high] of [-0.05, 0.12, 0.3].entries()) {
      wrap(shape, seat, 13, row * 0.24, wide * 0.27, (t) => [wide * (0.72 + 0.34 * Math.sin(Math.PI * (0.25 + 0.5 * t)) + row * 0.015), wide * (high + t * 0.62)], (t, edge) => mix(mix(leaf, fresh, 0.35 + 0.3 * row * t), linear("#4a3b24"), Math.max(ease(0.75, 1, t), Math.abs(edge) * 0.45)));
    }
    // The petals stand up, and bow over the middle that they still hide.
    for (const row of [0, 1]) {
      wrap(shape, seat, 14, 0.1 + row * 0.22, wide * 0.19, (t, k) => {
        const own = 0.06 * Math.sin(k * 5.1 + row);
        return [wide * (0.93 - row * 0.09 + 0.16 * Math.sin(Math.PI * t) - lerp(0.72, 0.36, loose) * t ** 2 + own * t), wide * (0.45 + (lerp(0.75, 1.5, loose) + own) * Math.sin(t * 1.45))];
      }, (t, edge, k) => mix(mix(petals, linear("#b9c49a"), 0.55 * ease(0.45, 0, t)), linear("#d9a3ab"), (0.1 + 0.16 * (k % 3)) * t * (edge === 0 ? 0.4 : 1)));
    }
  }
}

function crocus(shape: ShapeBuilder, { random, petals, part }: Coming): void {
  const [deep, leaf, stripe, sheath, tan] = ["#3d5633", "#6d8852", "#dbe3c8", "#e9e6d3", "#b7a27c"].map(linear) as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const [dark, light] = [scale(petals, 0.5), mix(petals, linear("#ffffff"), 0.3)];
  const turn = random() * 7;
  for (let i = 0; i < 11; i++) {
    const heading = turn + i * GOLDEN;
    const long = lerp(0.055, 0.1, part) * between(random, 0.7, 1.15);
    const from: Vec3 = [Math.cos(heading) * 0.012, -0.008, Math.sin(heading) * 0.012];
    shape.leaf(from, () =>
      // A narrow leaf with a white line down its middle.
      blade(shape, bend(from, 7, long, () => heading, (t) => 1.45 - between(random, 0.35, 0.6) * t), { width: (t) => 0.0034 * (1 - t ** 3), fold: 0.5, color: (t, edge) => (edge === 0 ? mix(stripe, leaf, t * 0.4) : mix(deep, leaf, 0.3 + 0.7 * t)) }));
  }
  for (const [i, size] of [1, 0.72, 0.5].entries()) {
    const heading = turn + 0.8 + i * 2.3;
    const out = i === 0 ? 0.004 : 0.02;
    const from: Vec3 = [Math.cos(heading) * out, -0.008, Math.sin(heading) * out];
    const stem = bend(from, 6, size * lerp(0.04, 0.066, part), () => heading, (t) => 1.45 - 0.25 * i * t);
    const seat = seatOf(stem);
    const wide = size * lerp(0.0135, 0.0185, part);
    const long = wide * lerp(4.4, 4, part);
    tube(shape, stem, { sides: 10, radius: (t) => size * lerp(0.0052, 0.0044, t), color: (t) => mix(sheath, light, ease(0.7, 1, t) * 0.7) });
    // The sheath is torn open on one side, and dry at its tips.
    wrap(shape, { ...seat, at: along(seat.at, seat.up, -size * 0.022) }, 3, heading, size * 0.0085, (t) => [size * (0.0055 + 0.0062 * t), size * 0.046 * t], (t, edge) => mix(mix(sheath, tan, 0.25 * Math.abs(edge) + 0.75 * ease(0.65, 1, t)), leaf, 0.3 * ease(0.4, 0, t)));
    // Petals wound about each other, with fine dark lines that run up.
    const rows = 19;
    lathe(shape, along(seat.at, seat.up, -wide * 0.2), Array.from({ length: rows }, (_, k) => {
      const t = k / (rows - 1);
      return [k === rows - 1 ? 0 : wide * (0.3 + 0.7 * ease(0, 0.42, t)) * (1 - t ** 3.4) ** 0.75, long * t] as const;
    }), {
      sides: 48,
      up: seat.up,
      shape: (angle, t) => {
        // Each petal lies over the next, with an edge that shows.
        const fold = (((angle + t * 0.95) / (Math.PI * 2)) * 3 % 1 + 1) % 1;
        return 1 + (0.15 * fold - 0.07) * ease(0, 0.25, t) * lerp(0.8, 1.25, part);
      },
      color: (t, angle) => {
        const fold = (((angle + t * 0.95) / (Math.PI * 2)) * 3 % 1 + 1) % 1;
        const line = Math.max(Math.cos((fold - 0.5) * 34 * (1 - 0.35 * t)), 0) ** 3 * ease(0.95, 0.35, t);
        return mix(mix(mix(light, petals, ease(0.05, 0.5, t)), dark, 0.6 * line + 0.75 * ease(0.1, 0, fold)), light, 0.6 * ease(0.86, 1, fold) + 0.25 * t);
      },
    });
  }
}

function poppy(shape: ShapeBuilder, { random, petals, part, young }: Coming): void {
  const [stalk, deep, pale, hair] = ["#8a9a68", "#4d6040", "#a9b684", "#e3e2c0"].map(linear) as [Vec3, Vec3, Vec3, Vec3];
  join(shape, young(0.05), 0.5);
  const turn = random() * 7;
  for (const [i, size] of [1, 0.66].entries()) {
    const heading = turn + i * 2.5;
    const tall = lerp(0.095, 0.15, part) * (i ? 0.62 : 1);
    // It bows its head, and lifts it on the day it opens.
    const nods = lerp(3.5, 2.75, part * (i ? 0 : 1));
    const stem = bend([0, -0.006, 0], 18, tall, () => heading, (t) => 1.45 - 0.1 * t - nods * ease(0.62, 1.02, t));
    const thick = (t: number) => size * lerp(0.0036, 0.0025, t);
    tube(shape, stem, { sides: 8, radius: thick, color: (t) => mix(mix(deep, stalk, 0.4 + 0.6 * t), linear("#8d5f4d"), 0.3 * ease(0.5, 1, t)) });
    const seat = seatOf(stem);
    const wide = size * lerp(0.0135, 0.0165, part);
    const long = wide * 2.5;
    const split = i ? 0 : ease(0.35, 1, part);
    const swells = (t: number) => Math.sin(Math.PI * Math.min(0.06 + t * 0.94, 1)) ** 0.62 * (1.08 - 0.22 * t);
    // The petals lie crumpled inside, like silk in a pocket.
    lathe(shape, seat.at, Array.from({ length: 13 }, (_, k) => [k === 12 ? 0 : wide * 0.93 * swells(k / 12), long * 1.02 * (k / 12)] as const), {
      sides: 30,
      up: seat.up,
      shape: (angle, t) => 1 + 0.07 * Math.sin(angle * 9 + 4 * Math.sin(t * 9)) * split,
      color: (t, angle) => mix(petals, scale(petals, 0.42), 0.5 + 0.5 * Math.sin(angle * 9 + 4 * Math.sin(t * 9))),
    });
    // Two halves of a green shell, which part along a line.
    for (const half of [0, 1]) {
      const reach = Math.PI * lerp(1, 0.72, split);
      const shellAt = (t: number, s: number): Vec3 => {
        const angle = half * Math.PI + (s - 0.5) * reach * (1 - 0.25 * split * ease(0.5, 1, t));
        return around(seat, angle, wide * swells(t) * (1 + 0.05 + 0.2 * split * t), long * t * (1 - 0.06 * split));
      };
      const [rows, columns] = [11, 13];
      const vertices: number[] = [];
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const [t, s] = [row / (rows - 1), 1 - column / (columns - 1)];
          const at = shellAt(t, s);
          const out = subtract(at, along(seat.at, seat.up, long * lerp(0.3, 0.7, t)));
          vertices.push(shape.vertex(at, out, mix(mix(stalk, pale, 0.3 + 0.5 * noise(1, s * 9, t * 9, half)), linear("#9c5b45"), 0.55 * ease(0.38, 0.5, Math.abs(s - 0.5)) * split)));
        }
      }
      shape.grid(vertices, columns);
      for (let k = 0; k < 42; k++) {
        const [t, s] = [between(random, 0.04, 0.96), random()];
        const from = shellAt(t, s);
        const out = unit(subtract(from, along(seat.at, seat.up, long * lerp(0.35, 0.6, t))));
        bristle(shape, from, along(out, seat.up, 0.35), size * between(random, 0.005, 0.009), hair);
      }
    }
    for (let k = 0; k < 60; k++) {
      const t = between(random, 0.12, 0.98);
      const at = stem[Math.round(t * 18)]!;
      const [a, b] = [random() * 7, random() - 0.3];
      bristle(shape, along(at, [0, random() - 0.5, 0], 0.004), [Math.cos(a), b * 0.6, Math.sin(a)], size * between(random, 0.006, 0.01), hair);
    }
  }
}

/** One stiff hair. */
const bristle = (shape: ShapeBuilder, from: Vec3, way: Vec3, long: number, color: Vec3) =>
  blade(shape, [from, along(from, unit(way), long)], { width: () => 0.00035, soften: [0, 0.5, 0], color: () => color });

function thrift(shape: ShapeBuilder, { random, petals, part, young }: Coming): void {
  const [stalk, blush, paper, brown] = ["#8f9166", "#9a7462", "#cdb594", "#8c6244"].map(linear) as [Vec3, Vec3, Vec3, Vec3];
  join(shape, young(0.05), 0.55);
  const turn = random() * 7;
  for (const [i, size] of [1, 0.8, 0.62].entries()) {
    const heading = turn + i * 2.2;
    const stem = bend([Math.cos(heading) * 0.008, 0.004, Math.sin(heading) * 0.008], 8, lerp(0.05, 0.095, part) * [1, 0.76, 0.5][i]!, () => heading, (t) => 1.42 - 0.18 * i - 0.12 * t);
    tube(shape, stem, { sides: 7, radius: () => size * 0.0021, color: (t) => mix(stalk, blush, 0.2 + 0.6 * t) });
    const seat = seatOf(stem);
    const wide = size * lerp(0.0105, 0.014, part);
    // A brown paper cuff hangs down the stalk.
    lathe(shape, along(seat.at, seat.up, -wide * 1.1), [[0.24, 0], [0.34, 0.5], [0.42, 1.15]].map(([r, h]) => [r! * wide, h! * wide] as const), { sides: 9, up: seat.up, shape: (angle) => 1 + 0.12 * Math.sin(angle * 4), color: (t) => mix(brown, paper, 0.2 + 0.5 * t) });
    lathe(shape, seat.at, [[0.35, -0.05], [0.8, 0.22], [0.92, 0.6], [0.78, 1.05], [0.4, 1.32], [0, 1.4]].map(([r, h]) => [r! * wide, h! * wide] as const), { sides: 14, up: seat.up, color: (t) => mix(brown, petals, ease(0.3, 0.8, t)) });
    for (const [row, high] of [0, 0.22, 0.45].entries()) {
      wrap(shape, seat, 8 - row, row * 0.4, wide * 0.42, (t) => [wide * (0.5 + 0.55 * Math.sin(Math.PI * (0.1 + 0.62 * t)) - 0.05 * row), wide * (high - 0.08 + t * 0.78)], (t, edge) => mix(mix(brown, paper, 0.25 + 0.5 * t + 0.35 * Math.abs(edge)), petals, 0.22 * row * t));
    }
    // Small pink buds are pressed together at the top, and push out one after another.
    const many = 26;
    for (let k = 0; k < many; k++) {
      const high = 1 - (k + 0.5) / many;
      const [angle, level] = [k * GOLDEN, Math.sqrt(1 - high * high)];
      const out = unit(subtract(around(seat, angle, level, high), seat.at));
      const own = wide * 0.24 * lerp(0.75, 1.15, random()) * lerp(0.75, 1.1, part);
      lathe(shape, along(along(seat.at, seat.up, wide * 0.55), out, wide * 0.68), [[0.7, 0], [1, 0.6], [0.7, 1.3], [0, 1.7]].map(([r, h]) => [r! * own, h! * own] as const), { sides: 6, up: out, color: (t) => mix(scale(petals, 0.62), mix(petals, linear("#ffffff"), 0.25), t) });
    }
  }
}
