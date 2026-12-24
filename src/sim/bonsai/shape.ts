import { DAY_MS } from "../growth";
import { smooth } from "../math";
import { createRandom, deriveSeed } from "../random";
import { add, along, clamp, cross, dot, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, type Shape, type Vec3 } from "../shapes/shape";
import { HABITS, type Habit, type TreeKind } from "./kinds";
import { budsOn, forwardAt, leavesFrom, passed, pointAt, radiusAt, STEP, strippedAt, type Limb } from "./tree";

export const MOSSY = linear("#66733a");
const [FRESH, HEALED] = [linear("#ecd3a0"), linear("#6d5d50")];
const COPPER = linear("#b8683a");
const [YOUNG, YOUNG_TIP] = [linear("#8fae3f"), linear("#c3d267")];
const [DEEP, DEEP_TIP] = [linear("#3d602c"), linear("#82a552")];
const [MAPLE, MAPLE_TIP] = [linear("#456b2c"), linear("#7fa04a")];

const [NEEDLE, NEEDLE_TIP] = [linear("#2f5236"), linear("#6d8f58")];
const [CANDLE, CANDLE_TIP] = [linear("#a9b866"), linear("#ecdfae")];
/** Wood without its bark, on the day it comes off and after some weeks in the sun. */
const [STRIPPED, SILVER] = [linear("#d3ab78"), linear("#c4c1b6")];
/** In days. */
const BLEACHES = 40;

/** By order, the corners around a limb. */
const SIDES = [24, 14, 4, 3] as const;
/** A branch thinner than this is a shoot. */
const SLIGHT = 0.017;
/** Thick limbs carry leaves only while their wood is this young, in days. */
const BARES = 14;

export interface BonsaiShape extends Shape {
  /** For each vertex, its limb's place in the list and how far along that it is. */
  owner: Uint16Array;
  along: Float32Array;
  /**
   * Where a vertex of wood is in its limb: across it two ways and along it, and then how much bark there is. On a leaf
   * that stays, all are 0. On one that falls it is the foot of the leaf, and then when its turn comes, from -0.01 for
   * the first to -1 for the last. On wood that lost its bark the last one is 2, and on needles only the second one is
   * more than 0, because snow stays on them. On a candle it is as on a leaf that falls, and on a flower the same but from
   * -1.01 to -2.
   */
  grain: Float32Array;
  /** For each limb, and then for the end, its first vertex and its first index. */
  starts: Uint32Array;
  crown: Crown;
}

/** The middle of the crown and its size, to shade it as one. */
interface Crown {
  at: Vec3;
  high: number;
  wide: number;
}

/** The room that the last whole tree needed, and a little more. The next one is mostly as large. */
let roomy = 1 << 15;

/** Collects the shape in one go. A tree is drawn anew many times a second while it bends or grows, so this makes no small lists. */
export class Sheet {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  grain: Float32Array;
  owner: Uint16Array;
  along: Float32Array;
  indices: Uint32Array;
  size = 0;
  corners = 0;
  /** What is added belongs here. */
  limb = 0;
  from = 0;

  constructor(private room: number) {
    this.positions = new Float32Array(room * 3);
    this.normals = new Float32Array(room * 3);
    this.colors = new Float32Array(room * 3);
    this.grain = new Float32Array(room * 4);
    this.owner = new Uint16Array(room);
    this.along = new Float32Array(room);
    this.indices = new Uint32Array(room * 3);
  }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    if (this.size === this.room) this.grow();
    const v = this.size++;
    const at = v * 3;
    const long = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    this.positions[at] = x;
    this.positions[at + 1] = y;
    this.positions[at + 2] = z;
    this.normals[at] = nx / long;
    this.normals[at + 1] = ny / long;
    this.normals[at + 2] = nz / long;
    this.colors[at] = r;
    this.colors[at + 1] = g;
    this.colors[at + 2] = b;
    this.owner[v] = this.limb;
    this.along[v] = this.from;
    return v;
  }

  bark(v: number, x: number, y: number, z: number, amount: number): void {
    this.grain[v * 4] = x;
    this.grain[v * 4 + 1] = y;
    this.grain[v * 4 + 2] = z;
    this.grain[v * 4 + 3] = amount;
  }

  put(at: Vec3, normal: Vec3, color: Vec3): number {
    return this.vertex(at[0], at[1], at[2], normal[0], normal[1], normal[2], color[0], color[1], color[2]);
  }

  triangle(a: number, b: number, c: number): void {
    if (this.corners + 3 > this.indices.length) this.indices = longer(this.indices, new Uint32Array(this.indices.length * 2));
    this.indices[this.corners++] = a;
    this.indices[this.corners++] = b;
    this.indices[this.corners++] = c;
  }

  /** Joins two rings of as many corners. */
  join(below: readonly number[], ring: readonly number[]): void {
    for (let k = 0; k < below.length; k++) {
      const beside = (k + 1) % ring.length;
      this.triangle(below[k]!, ring[k]!, below[beside]!);
      this.triangle(below[beside]!, ring[k]!, ring[beside]!);
    }
  }

  /** Works out from its triangles how the light falls on what was added since. */
  smooth(vertex: number, corner: number): void {
    const { positions: p, normals, indices } = this;
    normals.fill(0, vertex * 3, this.size * 3);
    for (let i = corner; i < this.corners; i += 3) {
      const [a, b, c] = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3];
      const [ux, uy, uz] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
      const [vx, vy, vz] = [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (let k = 0; k < 3; k++) {
        const at = indices[i + k]! * 3;
        normals[at]! += x;
        normals[at + 1]! += y;
        normals[at + 2]! += z;
      }
    }
    for (let at = vertex * 3; at < this.size * 3; at += 3) {
      const long = Math.sqrt(normals[at]! ** 2 + normals[at + 1]! ** 2 + normals[at + 2]! ** 2) || 1;
      normals[at]! /= long;
      normals[at + 1]! /= long;
      normals[at + 2]! /= long;
    }
  }

  private grow(): void {
    this.room *= 2;
    this.positions = longer(this.positions, new Float32Array(this.room * 3));
    this.normals = longer(this.normals, new Float32Array(this.room * 3));
    this.colors = longer(this.colors, new Float32Array(this.room * 3));
    this.grain = longer(this.grain, new Float32Array(this.room * 4));
    this.owner = longer(this.owner, new Uint16Array(this.room));
    this.along = longer(this.along, new Float32Array(this.room));
  }
}

function longer<T extends Float32Array | Uint16Array | Uint32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}

/**
 * The tree as it looks at this age. To draw only what stands on one limb, name the first that is wanted, and give
 * the crown it was shaded by before.
 */
export function bonsaiShape(limbs: readonly Limb[], seed: number, now: number, first = 0, crown: Crown = crownOf(limbs), tree: TreeKind = "elm", rootsShown = 0): BonsaiShape {
  const habit: Drawn = { ...HABITS[tree], clean: rootsShown };
  const sheet = new Sheet(first > 0 ? 1 << 13 : roomy);
  const starts = new Uint32Array((limbs.length - first + 1) * 2);
  for (let i = first; i <= limbs.length; i++) {
    starts.set([sheet.size, sheet.corners], (i - first) * 2);
    const limb = limbs[i];
    if (!limb) break;
    sheet.limb = i - first;
    drawWood(sheet, limb, limbs[limb.parent], seed, now, habit);
    if (limb.wiredAt !== undefined) drawWire(sheet, limb, now);
    if (habit.sheds) drawFork(sheet, limb, now, habit, crown);
    if (habit.leaf.shape === "needles") drawTip(sheet, limb, now, habit, crown);
    drawLeaves(sheet, limb, crown, now, habit);
    if (habit.flowers) drawFlowers(sheet, limb, crown, now, habit);
  }
  const { size, corners } = sheet;
  if (first === 0) roomy = Math.ceil(size * 1.15);
  return {
    positions: sheet.positions.subarray(0, size * 3),
    normals: sheet.normals.subarray(0, size * 3),
    colors: sheet.colors.subarray(0, size * 3),
    grain: sheet.grain.subarray(0, size * 4),
    owner: sheet.owner.subarray(0, size),
    along: sheet.along.subarray(0, size),
    indices: sheet.indices.subarray(0, corners),
    starts,
    crown,
  };
}

/** The whole tree with only the limbs from `first` on drawn anew, however large they have become. All else stays as it is, and so do the lists themselves when nothing has another size. */
export function putBack(whole: BonsaiShape, part: BonsaiShape, first: number): BonsaiShape {
  const count = part.starts.length / 2 - 1;
  const [vertex, corner] = [whole.starts[first * 2]!, whole.starts[first * 2 + 1]!];
  const [lastVertex, lastCorner] = [whole.starts[(first + count) * 2]!, whole.starts[(first + count) * 2 + 1]!];
  const [more, further] = [vertex + part.owner.length - lastVertex, corner + part.indices.length - lastCorner];
  if (more === 0 && further === 0) {
    for (const [name, size] of [["positions", 3], ["normals", 3], ["colors", 3], ["grain", 4], ["along", 1]] as const) whole[name].set(part[name], vertex * size);
    for (let i = 0; i < part.indices.length; i++) whole.indices[corner + i] = part.indices[i]! + vertex;
    return whole;
  }
  const sew = <T extends Float32Array | Uint16Array | Uint32Array>(to: T, from: T, middle: T, size: number, [start, end]: readonly [number, number]): T => {
    to.set(from.subarray(0, start * size));
    to.set(middle, start * size);
    to.set(from.subarray(end * size), start * size + middle.length);
    return to;
  };
  const here = [vertex, lastVertex] as const;
  const numbers = (name: "positions" | "normals" | "colors" | "grain" | "along", size: number) =>
    sew(new Float32Array(whole[name].length + more * size), whole[name], part[name], size, here);
  const indices = sew(new Uint32Array(whole.indices.length + further), whole.indices, part.indices, 1, [corner, lastCorner]);
  for (let i = corner; i < corner + part.indices.length; i++) indices[i]! += vertex;
  for (let i = corner + part.indices.length; i < indices.length; i++) indices[i]! += more;
  const owner = sew(new Uint16Array(whole.owner.length + more), whole.owner, part.owner, 1, here);
  for (let i = vertex; i < vertex + part.owner.length; i++) owner[i]! += first;
  const starts = whole.starts.map((start, i) => {
    const limb = i >> 1;
    if (limb < first) return start;
    if (limb < first + count) return part.starts[i - first * 2]! + (i % 2 ? corner : vertex);
    return start + (i % 2 ? further : more);
  });
  return {
    positions: numbers("positions", 3),
    normals: numbers("normals", 3),
    colors: numbers("colors", 3),
    grain: numbers("grain", 4),
    along: numbers("along", 1),
    owner,
    indices,
    starts,
    crown: whole.crown,
  };
}

/** A tree as it stood before it was bent. */
export interface Still {
  positions: Float32Array;
  normals: Float32Array;
  starts: Uint32Array;
  paths: Vec3[][];
}
export const stillOf = ({ positions, normals, starts }: BonsaiShape, limbs: readonly Limb[]): Still => ({
  positions: positions.slice(),
  normals: normals.slice(),
  starts: starts.slice(),
  paths: limbs.map(({ path }) => path),
});

/**
 * Moves the limbs from `first` up to `end` to where they are now, each in one piece, instead of drawing them again.
 * That is many times quicker and nearly the same, so it serves for as long as a hand bends what they stand on.
 */
export function carryAlong(whole: BonsaiShape, still: Still, limbs: readonly Limb[], first: number, end: number): void {
  for (let i = first; i < end; i++) {
    const [was, is] = [still.paths[i]!, limbs[i]!.path];
    const [foot, to] = [was[0]!, is[0]!];
    // The smallest turn that brings the one way onto the other: around `x, y, z`, with `c` as its cosine.
    const [a, b] = [unit(subtract(was.at(-1)!, foot)), unit(subtract(is.at(-1)!, to))];
    const [x, y, z] = cross(a, b);
    const c = dot(a, b);
    const k = 1 / Math.max(1 + c, 1e-6);
    const [xx, xy, xz] = [c + x * x * k, x * y * k - z, x * z * k + y];
    const [yx, yy, yz] = [x * y * k + z, c + y * y * k, y * z * k - x];
    const [zx, zy, zz] = [x * z * k - y, y * z * k + x, c + z * z * k];
    const [from, until, at] = [still.starts[i * 2]! * 3, still.starts[(i + 1) * 2]! * 3, whole.starts[i * 2]! * 3];
    const { positions: p, normals: n } = whole;
    for (let v = from, w = at; v < until; v += 3, w += 3) {
      const [px, py, pz] = [still.positions[v]! - foot[0], still.positions[v + 1]! - foot[1], still.positions[v + 2]! - foot[2]];
      p[w] = to[0] + xx * px + xy * py + xz * pz;
      p[w + 1] = to[1] + yx * px + yy * py + yz * pz;
      p[w + 2] = to[2] + zx * px + zy * py + zz * pz;
      const [nx, ny, nz] = [still.normals[v]!, still.normals[v + 1]!, still.normals[v + 2]!];
      n[w] = xx * nx + xy * ny + xz * nz;
      n[w + 1] = yx * nx + yy * ny + yz * nz;
      n[w + 2] = zx * nx + zy * ny + zz * nz;
    }
  }
}

function crownOf(limbs: readonly Limb[]): Crown {
  const tips = limbs.filter(({ order }) => order > 0).map(({ path }) => path.at(-1)!);
  if (tips.length === 0) return { at: limbs[0]!.path.at(-1)!, high: 0.1, wide: 0.1 };
  const sum = tips.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
  const at = scale(sum, 1 / tips.length);
  return {
    at,
    high: Math.max(0.1, ...tips.map((tip) => Math.abs(tip[1] - at[1]))),
    wide: Math.max(0.1, ...tips.map((tip) => Math.hypot(tip[0] - at[0], tip[2] - at[2]))),
  };
}

/** How a tree is drawn: by its kind, and with less moss on its foot the more often it was repotted, from 0 to 1. */
type Drawn = Habit & { clean?: number };

/** Moss climbs a little way up the foot of an old trunk. */
const mossAt = (s: number, [x, y, z]: Vec3, seed: number) => 0.8 * ease(0.62, 0.3, noise(seed + 9, x * 14, y * 9, z * 14) * 0.75 + s * 2.4);

/** Below this height the trunk stands upright on its roots, whichever way it leans further up. */
const STANDS = 0.16;
/** The trunk with roots begins this far below the soil. */
const BELOW = 0.07;

/** Which way a limb goes, for the rings around it. */
function wayAt(limb: Limb, s: number): Vec3 {
  const forward = unit(subtract(pointAt(limb, Math.min(s + STEP, limb.length)), pointAt(limb, Math.max(s - STEP, 0))));
  return isFirst(limb) && s < STANDS ? unit(mix([0, 1, 0], forward, ease(0, STANDS, s))) : forward;
}
const isFirst = ({ parent }: Limb): boolean => parent < 0;

/** For each point of a path, the side that angles around it are counted from. It turns with the path and never twists. */
const sides = new WeakMap<Vec3[], Vec3[]>();
function sideAt(limb: Limb, s: number, forward: Vec3): Vec3 {
  let all = sides.get(limb.path);
  if (!all) {
    let side: Vec3 | undefined;
    all = limb.path.map((_, i) => {
      const way = wayAt(limb, Math.min(i * STEP, limb.length));
      return (side = side ? unit(along(side, way, -dot(side, way))) : sideOf(way));
    });
    sides.set(limb.path, all);
  }
  const side = all[Math.min(Math.round(s / STEP), all.length - 1)]!;
  return unit(along(side, forward, -dot(side, forward)));
}

/** How far the bark of a limb is from its middle, at this angle. */
function girthAt(limb: Limb, s: number, angle: number, now: number, seed: number): number {
  const [c, n] = [Math.cos(angle), Math.sin(angle)];
  if (limb.order > 1) return radiusAt(limb, s, now);
  const uneven = lerp(0.88, 1.12, noise(limb.seed, c * 1.4 + 9, s * 9, n * 1.4 + 9));
  return radiusAt(limb, s, now) * uneven * (isFirst(limb) ? 1 + 0.5 * Math.max(1 - s / 0.3, 0) ** 2 : 1) + (isFirst(limb) ? rootAt(limb, s, angle, now, seed) : 0);
}

interface Root {
  at: number;
  strong: number;
  high: number;
  narrow: number;
}
/** The roots of the last tree, because they are asked for at every point of its foot. */
let roots: { seed: number; all: Root[] } | undefined;
function rootsOf(seed: number): Root[] {
  if (roots?.seed !== seed) {
    const all = Array.from({ length: 7 }, (_, i) => {
      const [turn, strong, high] = [noise(seed + i, 0.5, 1.5, 0.5), noise(seed + i, 3.5, 0.5, 0.5), noise(seed + i, 5.5, 0.5, 0.5)];
      return { at: i * ((Math.PI * 2) / 7) + turn * 1.1, strong: 0.6 + 1.9 * strong, high: lerp(0.09, 0.17, high), narrow: lerp(16, 30, turn) };
    });
    roots = { seed, all };
  }
  return roots!.all;
}

/** How far roots reach out of the trunk here. Each goes its own way, and they grow as the trunk does. */
function rootAt(limb: Limb, s: number, angle: number, now: number, seed: number): number {
  if (s > 0.17) return 0;
  let reach = 0;
  for (const { at, strong, high, narrow } of rootsOf(seed)) {
    if (s < high) reach = Math.max(reach, strong * (1 - s / high) ** 2.8 * Math.exp((Math.cos(angle - at) - 1) * narrow));
  }
  return reach * radiusAt(limb, 0, now);
}

/** The foot of the trunk goes up to here. */
const FOOT_HIGH = 0.2;
/** Where roots leave the trunk: which way each goes and how strong it is, from 0 to 1, how thick the trunk is there, and how high its wood is at a place beside it. */
export function rootsFrom(trunk: Limb, seed: number, now: number): { thick: number; all: { way: Vec3; strong: number }[]; woodAt: (x: number, z: number) => number } {
  const foot = around(trunk, 0);
  const woodAt = (x: number, z: number): number => {
    const way: Vec3 = [x - foot.middle[0], 0, z - foot.middle[2]];
    const [far, angle] = [Math.hypot(way[0], way[2]), Math.atan2(dot(way, foot.up), dot(way, foot.side))];
    let s = 0;
    while (s < FOOT_HIGH && girthAt(trunk, s, angle, now, seed) > far) s += 0.004;
    return s === 0 ? -Infinity : foot.middle[1] + s;
  };
  return { thick: girthOf(trunk, now), all: rootsOf(seed).map(({ at, strong }) => ({ way: outAt(foot, at), strong: clamp((strong - 0.6) / 1.9) })), woodAt };
}
const girthOf = (trunk: Limb, now: number): number => radiusAt(trunk, 0, now) * 1.5;

/** What is known about a ring around a limb. */
interface Around {
  s: number;
  middle: Vec3;
  forward: Vec3;
  side: Vec3;
  up: Vec3;
}
function around(limb: Limb, s: number): Around {
  const forward = wayAt(limb, s);
  const side = sideAt(limb, s, forward);
  return { s, middle: pointAt(limb, s), forward, side, up: cross(side, forward) };
}
const outAt = ({ side, up }: Around, angle: number): Vec3 => add(scale(side, Math.cos(angle)), scale(up, Math.sin(angle)));

/** The bark of a limb where another one leaves it. */
interface Bark {
  at: Vec3;
  out: Vec3;
  grain: readonly [number, number, number];
}
/** The place on the bark that is `high` along the limb and `beside` around it, seen from where `out` leaves it at `s`. */
function barkAt(limb: Limb, s: number, out: Vec3, high: number, beside: number, now: number, seed: number): Bark {
  const place = around(limb, clamp(s + high, 0, limb.length));
  const angle = Math.atan2(dot(out, place.up), dot(out, place.side)) + beside;
  const way = outAt(place, angle);
  const girth = girthAt(limb, place.s, angle, now, seed);
  return { at: along(place.middle, way, girth), out: way, grain: [Math.cos(angle) * girth, Math.sin(angle) * girth, place.s] };
}

/** By how many times its own thickness a branch is wider where it leaves the trunk: up and down, and beside. */
const COLLAR = { high: 1.75, wide: 1.45 };
/** Rings between the bark of the trunk and the branch. */
const FLOWS = 6;

/** How much of the bark of old wood it has here, from 0 to 1. */
const barkOf = (limb: Limb, s: number, now: number): number => clamp((now - passed(limb, s)) / (25 * DAY_MS)) * (limb.order > 1 ? 0.6 : 1);

function woodColor(limb: Limb, at: Vec3, s: number, old: number, seed: number, { bark, clean = 0 }: Drawn): Vec3 {
  const { order } = limb;
  // Broad and soft here, and the same for trunk and branches where they meet. The fine grain comes from the light on it, where it is drawn.
  const patch = order > 1 ? 0.3 : noise(seed + 1, at[0] * 9 + 9, at[1] * 6, at[2] * 9 + 9);
  const color = mix(bark.twig, mix(bark.dark, bark.pale, patch), old);
  return isFirst(limb) ? mix(color, MOSSY, mossAt(s, at, seed) * (1 - 0.8 * clean)) : color;
}

/** A part of a limb that has no bark: a dead end from some place on, or a streak that runs down from a dead branch. */
interface Bared {
  from: number;
  /** How far it reaches down from there. */
  long: number;
  /** Its middle and half its width, as angles. Without them it goes all around. */
  at?: { angle: number; half: number };
  days: number;
}
function baredOf(limb: Limb, now: number): Bared[] {
  const { dead, streaks = [], seed } = limb;
  const all: Bared[] = [];
  for (const { from, at } of dead?.stripped ?? []) if (at <= now) all.push({ from, long: from > 0 ? 0.13 : 0, days: (now - at) / DAY_MS });
  for (const { foot, way, wide, at } of streaks) {
    if (at > now || foot > limb.length) continue;
    const place = around(limb, foot);
    const angle = Math.atan2(dot(way, place.up), dot(way, place.side));
    const half = clamp((wide * 1.15) / radiusAt(limb, foot, now), 0.25, 1.1);
    all.push({ from: foot, long: lerp(0.1, 0.24, noise(seed, foot * 50, 3, 3)), at: { angle, half }, days: (now - at) / DAY_MS });
  }
  return all;
}
/** How bare it is here, from 0 to 1, and for how many days. */
function bareAt(all: readonly Bared[], s: number, angle: number, seed: number): readonly [number, number] {
  let [most, since] = [0, 0];
  for (const { from, long, at, days } of all) {
    let bare: number;
    if (at) {
      const down = (from - s) / long;
      if (down > 1 || down < -0.35) continue;
      // It gets narrower on its way, and winds a little as the wood does.
      const turned = angle - at.angle - down * 0.5;
      const beside = Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)));
      const half = at.half * (down < 0 ? Math.sqrt(1 + down / 0.35) : (1 - down) ** 0.7);
      bare = clamp(0.5 + (half - beside) * 2.2);
    } else {
      // On the living part, the bark ends in tongues.
      const edge = from - long * noise(seed + 21, Math.cos(angle) * 1.3 + 4, 0, Math.sin(angle) * 1.3 + 4) ** 1.5 * 1.6;
      bare = long === 0 ? 1 : clamp(0.5 + (s - edge) * 30);
    }
    if (bare > most) [most, since] = [bare, days];
  }
  return [most, since];
}
const bleached = (days: number): Vec3 => mix(STRIPPED, SILVER, 1 - Math.exp((-3 * days) / BLEACHES));
/** Without its bark, wood is slimmer, and a dead end wears away towards its tip. */
const wornAt = ({ dead, length }: Limb, s: number): number => (dead && s > dead.from ? 0.88 * (1 - 0.5 * ((s - dead.from) / (length - dead.from || 1)) ** 2.4) : 0.88);

function drawWood(sheet: Sheet, limb: Limb, on: Limb | undefined, seed: number, now: number, habit: Drawn): void {
  const { rough, ages } = habit.bark;
  const plates = (s: number, old: number): number => old * rough * (ages > 0 ? 0.35 + 0.65 * (1 - Math.exp((passed(limb, s) - now) / (ages * DAY_MS))) : 1);
  const bared = limb.dead || limb.streaks ? baredOf(limb, now) : [];
  const { order, length, cutAt } = limb;
  // Around a thin shoot, nobody sees as many corners.
  const count = isFirst(limb) ? 44 : order < 2 && radiusAt(limb, 0, now) < SLIGHT ? 7 : SIDES[order]!;
  const [firstVertex, firstCorner] = [sheet.size, sheet.corners];
  let below: number[] = [];
  const ringOf = (place: Around, girth: (angle: number) => number): void => {
    const old = barkOf(limb, place.s, now);
    sheet.from = place.s;
    const ring: number[] = [];
    const { middle, side, up } = place;
    // Twigs are many and small, so all of a ring is the same there.
    const twig = order > 1 ? { wide: Math.max(girth(0), habit.finest), color: woodColor(limb, middle, place.s, habit.sheds ? Math.max(old, 1 - place.s / 0.06) : old, seed, habit) } : undefined;
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2;
      const [c, n] = [Math.cos(angle), Math.sin(angle)];
      const [bare, days] = bared.length > 0 ? bareAt(bared, place.s, angle, limb.seed) : NOTHING;
      const wide = (twig ? twig.wide : girth(angle)) * (bare > 0 ? lerp(1, wornAt(limb, place.s) * (1 + 0.42 * (noise(limb.seed, Math.cos(angle + place.s * 6) * 3 + 5, place.s * 4, Math.sin(angle + place.s * 6) * 3 + 5) - 0.5)), bare) : 1);
      const [ox, oy, oz] = [side[0] * c + up[0] * n, side[1] * c + up[1] * n, side[2] * c + up[2] * n];
      const [x, y, z] = [middle[0] + ox * wide, middle[1] + oy * wide, middle[2] + oz * wide];
      const bark = twig ? twig.color : woodColor(limb, [x, y, z], place.s, old, seed, habit);
      const color = bare > 0 ? mix(bark, bleached(days), ease(0.35, 0.65, bare)) : bark;
      const v = sheet.vertex(x, y, z, ox, oy, oz, color[0], color[1], color[2]);
      sheet.bark(v, c * wide, n * wide, place.s, lerp(plates(place.s, old), 2, bare));
      ring.push(v);
    }
    if (below.length > 0) sheet.join(below, ring);
    below = ring;
  };

  let begins = 0;
  let seam: { ring: number[]; bark: Bark[] } | undefined;
  /** A leader takes over the whole width of the trunk it grew from, once it is strong enough. */
  let stump = 0;
  if (order === 1 && on) {
    // It comes out of the bark here.
    const forward = forwardAt(limb, 0);
    const root = around(on, Math.min(limb.foot, on.length));
    const out = unit(along(forward, root.forward, -dot(forward, root.forward)));
    const trunk = radiusAt(on, root.s, now);
    const leaves = trunk / clamp(dot(forward, out), 0.45, 1);
    if (length <= leaves) {
      if (cutAt !== undefined && strippedAt(on, root.s) === undefined) drawScar(sheet, limb, on, out, now, seed, habit);
      return;
    }
    const thick = radiusAt(limb, 0, now);
    begins = Math.min(leaves + thick * 1.8, length);
    const [exit, free] = [around(limb, leaves), around(limb, begins)];
    const across = cross(root.forward, out);
    const [high, wide] = [thick * COLLAR.high, Math.min((thick * COLLAR.wide) / trunk, 1.05)];
    const angles = Array.from({ length: count }, (_, k) => (k / count) * Math.PI * 2);
    const bark = angles.map((angle) => {
      const way = outAt(free, angle);
      const [a, b] = [dot(way, root.forward), dot(way, across)];
      const long = Math.hypot(a, b) || 1;
      return barkAt(on, root.s, out, (a / long) * high, -(b / long) * wide, now, seed);
    });
    const girths = angles.map((angle) => girthAt(limb, begins, angle, now, seed));
    const bys = angles.map((angle) => along(exit.middle, outAt(exit, angle), girthAt(limb, leaves, angle, now, seed)));
    const tos = angles.map((angle, k) => along(free.middle, outAt(free, angle), girths[k]!));
    const last = barkOf(limb, begins, now);
    for (let i = 0; i < FLOWS; i++) {
      const t = i / FLOWS;
      sheet.from = begins * t;
      const color = barkOf(limb, begins * t, now);
      const old = lerp(1, last, t);
      const ring = angles.map((angle, k) => {
        const [from, by, to, girth] = [bark[k]!.at, bys[k]!, tos[k]!, girths[k]!];
        const [a, b, c] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
        const point: Vec3 = [from[0] * a + by[0] * b + to[0] * c, from[1] * a + by[1] * b + to[1] * c, from[2] * a + by[2] * b + to[2] * c];
        // The first ring lies just below the bark, so that nothing shows between them.
        const [bare, days] = bared.length > 0 ? bareAt(bared, begins * t, angle, limb.seed) : NOTHING;
        const v = sheet.put(i === 0 ? along(point, bark[k]!.out, -0.0015) : point, bark[k]!.out, bare > 0.5 ? bleached(days) : woodColor(limb, point, begins * t, color, seed, habit));
        const [gx, gy, gz] = bark[k]!.grain;
        // The fibres of bare wood run out of the trunk along the branch.
        if (bare > 0.5) sheet.bark(v, Math.cos(angle) * girth, Math.sin(angle) * girth, begins * t, 2);
        else sheet.bark(v, lerp(gx, Math.cos(angle) * girth, t), lerp(gy, Math.sin(angle) * girth, t), lerp(gz, begins, t), plates(begins * t, old));
        return v;
      });
      if (i === 0) seam = { ring, bark };
      else sheet.join(below, ring);
      below = ring;
    }
  } else if (order === 0 && on) {
    const trunk = radiusAt(on, Math.min(limb.foot, on.length), now);
    stump = Math.max(trunk - radiusAt(limb, 0, now), 0) * ease(0.3, 0.6, radiusAt(limb, 0, now) / trunk);
  }

  const wide = radiusAt(limb, 0, now) + stump;
  for (const s of ringsOf(limb, begins, habit)) {
    const more = stump > 0 ? stump * (1 - ease(0, wide * 3.5, s)) : 0;
    const place = around(limb, s);
    if (isFirst(limb) && s === 0) place.middle = along(place.middle, [0, 1, 0], -BELOW);
    ringOf(place, (angle) => girthAt(limb, s, angle, now, seed) * (isFirst(limb) && s === 0 ? 1.3 : 1) + more);
  }
  if (order <= 1) sheet.smooth(firstVertex, firstCorner);
  // Where it leaves the trunk, the light falls on it as on the trunk.
  seam?.ring.forEach((v, k) => sheet.normals.set(seam!.bark[k]!.out, v * 3));

  if (cutAt === undefined || order === 3) return;
  if (strippedAt(limb, length) !== undefined && order <= 1) return drawSplinters(sheet, limb, below, bleached(bareAt(bared, length, 0, limb.seed)[1]), now);
  // The cut is pale at first, and slowly heals over.
  const color = mix(FRESH, HEALED, ease(1, 21, (now - cutAt) / DAY_MS));
  const end = around(limb, length);
  const r = radiusAt(limb, length, now);
  sheet.from = length;
  const hub = sheet.put(along(end.middle, end.forward, r * 0.12), end.forward, color);
  const rim = Array.from({ length: count }, (_, k) => {
    const angle = (k / count) * Math.PI * 2;
    return sheet.put(along(end.middle, outAt(end, angle), girthAt(limb, length, angle, now, seed) * 0.95), end.forward, color);
  });
  rim.forEach((a, k) => sheet.triangle(hub, a, rim[(k + 1) % count]!));
}

const NOTHING = [0, 0] as const;

/** The end of dead wood is not cut but torn: its fibres go on in points of their own. */
function drawSplinters(sheet: Sheet, limb: Limb, below: readonly number[], color: Vec3, now: number): void {
  const { length, seed } = limb;
  const end = around(limb, length);
  const r = radiusAt(limb, length, now) * wornAt(limb, length);
  sheet.from = length;
  const deep = sheet.put(along(end.middle, end.forward, -r * 0.4), end.forward, scale(color, 0.45));
  sheet.bark(deep, 0, 0, length, 2);
  const tips = below.map((_, k) => {
    const angle = (k / below.length) * Math.PI * 2;
    const out = outAt(end, angle);
    const far = r * (0.4 + 6 * noise(seed + 5, Math.cos(angle) * 2.2 + 7, 0.5, Math.sin(angle) * 2.2 + 7) ** 2 * 1.3);
    const v = sheet.put(along(along(end.middle, out, r * 0.6), end.forward, far), out, color);
    sheet.bark(v, Math.cos(angle) * r * 0.6, Math.sin(angle) * r * 0.6, length + far, 2);
    return v;
  });
  sheet.join(below, tips);
  tips.forEach((a, k) => sheet.triangle(deep, a, tips[(k + 1) % tips.length]!));
}

/** Where the rings of a limb are. The finest wood needs fewer of them than its path has points, and the roots more. */
function ringsOf(limb: Limb, begins: number, { sheds }: Habit): number[] {
  const { path, order, length } = limb;
  // Without leaves, everybody sees where a twig begins.
  if (order > 1 && sheds) return path.map((_, i) => Math.min(i * STEP, length)).filter((_, i) => order === 2 || i === 0 || i === path.length - 1 || i === path.length >> 1);
  if (order > 1) return order === 3 || path.length <= 2 ? [Math.min(STEP, length) / (path.length > 2 ? 1 : 2), length] : path.slice(1).map((_, i) => Math.min((i + 1) * STEP, length));
  const rings = isFirst(limb) ? [0, 0.012, 0.024, 0.036, 0.05, 0.066, 0.085, 0.108, 0.135] : [begins];
  const from = rings.at(-1)!;
  for (let i = 0; i < path.length; i++) if (Math.min(i * STEP, length) > from + (i === path.length - 1 ? 1e-4 : STEP * 0.4)) rings.push(Math.min(i * STEP, length));
  return rings;
}

/** Where a branch was taken off at the trunk: a low swelling of bark around the cut, which closes over it in some months. */
function drawScar(sheet: Sheet, limb: Limb, on: Limb, out: Vec3, now: number, seed: number, habit: Drawn): void {
  const s = Math.min(limb.foot, on.length);
  const wide = radiusAt(limb, 0, now);
  const deep = radiusAt(on, s, now);
  const days = (now - (limb.cutAt ?? now)) / DAY_MS;
  const color = mix(FRESH, HEALED, ease(1, 21, days));
  const old = barkOf(on, s, now);
  const open = lerp(0.72, 0.28, ease(10, 120, days));
  const [vertex, corner] = [sheet.size, sheet.corners];
  sheet.from = 0;
  // It lies on the bark as a patch would: how wide it is, how high, and how much bark there is.
  const rings = [[1.5, -0.03, 1], [1.25, 0.03, 1], [open + 0.25, 0.2, 1], [open + 0.06, 0.2, 1], [open, 0.15, 0], [0, 0.15, 0]] as const;
  let below: number[] = [];
  /** What keeps the light of the bark around it, or lies flat. */
  const edge: (readonly [number, Vec3])[] = [];
  for (const [size, high, bark] of rings) {
    const ring = Array.from({ length: 16 }, (_, k) => {
      const angle = (k / 16) * Math.PI * 2;
      const place = barkAt(on, s, out, Math.cos(angle) * wide * size * 1.1, clamp((Math.sin(angle) * wide * size) / deep, -1.3, 1.3), now, seed);
      const at = along(place.at, place.out, wide * high);
      const v = sheet.put(at, place.out, bark ? woodColor(on, at, s, old, seed, habit) : color);
      sheet.bark(v, ...place.grain, bark * habit.bark.rough);
      if (below.length === 0 || !bark) edge.push([v, bark ? place.out : out]);
      return v;
    });
    if (below.length > 0) sheet.join(ring, below);
    below = ring;
  }
  sheet.smooth(vertex, corner);
  for (const [v, way] of edge) sheet.normals.set(way, v * 3);
}

/**
 * A tip that has come to rest ends in two or three finer ones, each with a leaf. They are too small to be cut one by
 * one, so they belong to their limb. Where a tree was cut more often there are more of them.
 */
function drawFork(sheet: Sheet, limb: Limb, now: number, habit: Habit, crown: Crown): void {
  const { length, cutAt, seed, finer, order, small } = limb;
  if (cutAt !== undefined || length < 0.02) return;
  // The top of the tree always ends in a fork, also while it still grows, or it would be a bare spike.
  const grown = Math.max(ease(2, 9, (now - passed(limb, length * 0.985)) / DAY_MS), order === 0 ? 0.75 : 0);
  if (grown === 0) return;
  const random = createRandom(deriveSeed(seed, 5));
  const forward = forwardAt(limb, length);
  const side = order === 0 ? sideAt(limb, length, forward) : sideOf(forward);
  const foot = pointAt(limb, length);
  const wide = Math.max(radiusAt(limb, length, now), habit.finest);
  const color = woodColor(limb, foot, length, 0, seed, habit);
  sheet.from = length;
  const count = finer > 0 ? 3 : 2;
  const open = order === 0 ? 1.7 : 1;
  for (let i = 0; i < count; i++) {
    const [far, bias, lift, late] = [random(), random(), random(), random()];
    const across = count === 3 ? (i - 1) * 0.75 : i === 0 ? 0.55 : -0.55;
    const way = unit(add(add(forward, scale(side, across * open + (bias - 0.5) * 0.4)), [0, 0.05 + lift * 0.35, 0]));
    const long = (order === 0 ? 0.06 : clamp(length * 0.5, 0.016, 0.05)) * lerp(0.55, 1.15, far) * grown;
    const [a, b] = [sideOf(way), cross(sideOf(way), way)];
    const tip = sheet.put(along(foot, way, long), way, color);
    const ring = [0, 1, 2].map((k) => {
      const out = add(scale(a, Math.cos(k * 2.094)), scale(b, Math.sin(k * 2.094)));
      return sheet.put(along(foot, out, wide), out, color);
    });
    ring.forEach((v, k) => sheet.triangle(v, tip, ring[(k + 1) % 3]!));
    if (grown > 0.4 && habit.leaf.shape === "lobed") hangLeaf(sheet, along(foot, way, long * 0.9), way, crown, late, habit.leaf.long * lerp(0.7, 1, far) * ease(0.4, 1, grown) * (finer > 0 ? 0.8 : 1) * small.by, now, limb);
  }
}

/** A single leaf of a tree that sheds them, at the end of a twig. */
function hangLeaf(sheet: Sheet, at: Vec3, way: Vec3, crown: Crown, late: number, size: number, now: number, limb: Limb): void {
  if (limb.thin > 0.3 + late * 0.7) return;
  const forward = unit([way[0], way[1] * 0.4 - 0.12, way[2]]);
  const face = unit(add(along([0, 1, 0], forward, -forward[1]), scale(sideOf(forward), (late - 0.5) * 0.8)));
  const from: Vec3 = [(at[0] - crown.at[0]) / crown.wide, (at[1] - crown.at[1]) / crown.high, (at[2] - crown.at[2]) / crown.wide];
  const out = unit([from[0], from[1] + 0.25, from[2]]);
  const light = lerp(0.6, 1.08, clamp(Math.hypot(...from) * 0.75 + from[1] * 0.3)) * lerp(0.85, 1.1, late);
  const old = ease(4, 14, (now - passed(limb, limb.length * 0.985)) / DAY_MS);
  lobed(sheet, ...at, ...forward, ...face, out[0] * 0.7 + face[0] * 0.7, out[1] * 0.7 + face[1] * 0.7 + 0.35, out[2] * 0.7 + face[2] * 0.7, size, old, light, 0.01 + 0.99 * ((late * 7.7) % 1));
}

/** Copper wire, wound around the part of the limb that was bent. */
function drawWire(sheet: Sheet, limb: Limb, now: number): void {
  const to = Math.min(limb.length * 0.8, Math.max(limb.full * 0.55, 0.12));
  const pitch = Math.max(radiusAt(limb, 0, now) * 2.6, 0.022);
  const steps = Math.ceil((to / pitch) * 9);
  const thin = clamp(radiusAt(limb, 0, now) * 0.2, 0.0028, 0.006);
  let below: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * to;
    const forward = forwardAt(limb, s);
    const side = sideOf(forward);
    const angle = (s / pitch) * Math.PI * 2;
    const out = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    const at = along(pointAt(limb, s), out, radiusAt(limb, s, now) * 1.08 + thin * 0.6);
    sheet.from = s;
    const ring = [out, forward, scale(out, -1), scale(forward, -1)].map((way) => sheet.put(along(at, way, thin), way, COPPER));
    if (below.length > 0) sheet.join(below, ring);
    below = ring;
  }
}

function drawLeaves(sheet: Sheet, limb: Limb, crown: Crown, now: number, { leaf: own, sheds }: Habit): void {
  const { order, length, finer, thin, small } = limb;
  const random = createRandom(limb.seed);
  // Where a tree is cut again and again, its leaves stay smaller and stand closer.
  const fine = clamp(finer / 2);
  const long = own.long * lerp(1, 0.78, fine);
  const apart = own.apart * lerp(1, own.closer, fine);
  const start = leavesFrom(limb);
  // Once the wood here is old, all of it that comes before `start` has been bare for long.
  const bare = order <= 1 && (now - passed(limb, Math.min(start, length))) / DAY_MS > BARES + 1;
  for (let s = (order <= 1 ? 0 : start) + apart / 2, i = 0; s <= length; s += s < small.from ? apart : apart * small.by, i++) {
    const [fan, wide, bright, late] = [random(), 0.85 + random() * 0.3, 0.82 + random() * 0.3, random()];
    const [aside, dip, drift] = [random() * 0.36 - 0.18, random() * 0.5 - 0.25, random()];
    if (bare && s < start) continue;
    // One after the other they grow small in the shade and go.
    const left = 1 - clamp((thin * 1.1 - ((late * 7.13) % 1)) / 0.1);
    if (left <= 0) continue;
    const days = (now - passed(limb, s)) / DAY_MS - late * 0.5;
    if (days <= 0 || (s < start && days > BARES)) continue;
    sheet.from = s;
    const [px, py, pz] = pointAt(limb, s);
    const forward = forwardAt(limb, s);
    // On both sides of a branch, some reaching far out and some forward, and all around a trunk.
    const angle = order === 0 ? i * GOLDEN : i % 2 === 0 ? 0 : Math.PI;
    const side = sideOf(forward);
    const over = cross(side, forward);
    const [ahead, out] = [lerp(0.25, 1.1, fan), order === 0 ? 0.8 : lerp(1, 0.5, fan)];
    const [c, n] = [Math.cos(angle) * out, Math.sin(angle) * out];
    let [wx, wy, wz] = [forward[0] * ahead + side[0] * c + over[0] * n + aside, 0, forward[2] * ahead + side[2] * c + over[2] * n - aside];
    let whole = 1 / (Math.sqrt(wx * wx + wz * wz) || 1);
    // Flat like a roof tile, with the tip a little lower than the foot or higher.
    [wx, wy, wz] = [wx * whole, dip * 0.7 - 0.08 + (order === 0 ? 0.5 : 0), wz * whole];
    whole = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz);
    [wx, wy, wz] = [wx * whole, wy * whole, wz * whole];
    // The way it faces: as far up as it can, and a little to one side.
    const roll = (drift - 0.5) * 0.7;
    let [fx, fy, fz] = [-wy * wx - wz * roll, 1 - wy * wy, -wy * wz + wx * roll];
    whole = 1 / (Math.sqrt(fx * fx + fy * fy + fz * fz) || 1);
    [fx, fy, fz] = [fx * whole, fy * whole, fz * whole];
    // Out of the crown, which shades it as one soft body.
    const [cx, cy, cz] = [(px - crown.at[0]) / crown.wide, (py - crown.at[1]) / crown.high, (pz - crown.at[2]) / crown.wide];
    const inside = Math.sqrt(cx * cx + cy * cy + cz * cz);
    whole = 1 / (Math.sqrt(cx * cx + (cy + 0.25) ** 2 + cz * cz) || 1);
    const [ox, oy, oz] = [cx * whole * 0.7 + fx * 0.7, (cy + 0.25) * whole * 0.7 + fy * 0.7 + 0.35, cz * whole * 0.7 + fz * 0.7];
    const light = lerp(0.6, 1.08, clamp(inside * 0.75 + cy * 0.3)) * bright;
    const old = ease(2, 12, days);
    const size = long * (s < small.from ? 1 : small.by) * smooth(clamp((days + 0.4) / 3.9)) * wide * left * (s < start ? 1 - ease(BARES - 5, BARES, days) : 1);
    const r = radiusAt(limb, s, now);
    // Each at a height of its own, so that a pad has some depth.
    if (own.shape === "needles") needles(sheet, [px, py, pz], forward, i * GOLDEN, [ox, oy + 0.55, oz], size * (finer > 0 ? 1.12 : 1), r, old, light, fan, drift, finer > 0 ? 2 : 3);
    else if (own.shape === "lobed") lobed(sheet, px + wx * r, py + wy * r + (drift - 0.5) * long * 0.25, pz + wz * r, wx, wy, wz, fx, fy, fz, ox, oy, oz, size, old, light, 0.01 + 0.99 * drift);
    else if (sheds) leaf(sheet, px + wx * r, py + wy * r + (drift - 0.5) * long * 0.4, pz + wz * r, wx, wy, wz, fx, fy, fz, ox, oy, oz, size, old, light, 0.01 + 0.99 * drift);
    else leaf(sheet, px + wx * r, py + wy * r + (drift - 0.35) * long * 0.8, pz + wz * r, wx, wy, wz, fx, fy, fz, ox, oy, oz, size, old, light);
  }
}

const [HEART, PETAL, RIM] = [linear("#c4637f"), linear("#f0c3cf"), linear("#fdeff1")];
/** How long a petal is, and how far a flower stands from the wood. */
const FLOWER = { petal: 0.0195, stalk: 0.019 };
/** The flowers of the next spring. They are part of the shape all year, and `src/bonsai/year.ts` closes them into buds, opens them and lets them fall. */
function drawFlowers(sheet: Sheet, limb: Limb, crown: Crown, now: number, { leaf: { long } }: Habit): void {
  for (const { s, own } of budsOn(limb, now)) {
    const at = pointAt(limb, s);
    const forward = forwardAt(limb, s);
    const side = sideOf(forward);
    const over = cross(side, forward);
    const from: Vec3 = [(at[0] - crown.at[0]) / crown.wide, (at[1] - crown.at[1]) / crown.high, (at[2] - crown.at[2]) / crown.wide];
    const outward = unit([from[0], from[1] + 0.35, from[2]]);
    const light = lerp(0.88, 1.08, clamp(Math.hypot(...from) * 0.75 + from[1] * 0.3));
    sheet.from = s;
    // One or two from one bud, all around the twig and mostly above it.
    const count = own < 0.45 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const [turn, drift] = [own * 40 + k * 2.4, (own * 13.7 + k * 0.39) % 1];
      const way = unit(add(add(scale(side, Math.cos(turn)), scale(over, Math.sin(turn) * 0.8 + 0.35)), scale(outward, 0.5)));
      const face = unit(add(way, scale(outward, 0.6)));
      flower(sheet, at, along(at, way, radiusAt(limb, s, now) + FLOWER.stalk * lerp(0.6, 1.3, drift)), face, add(add(scale(outward, 0.5), face), [0, 0.6, 0]), FLOWER.petal * lerp(0.85, 1.2, drift) * (long / 0.064), light * lerp(0.92, 1.08, own), turn, 1.01 + 0.99 * drift);
    }
  }
}
/** Five petals in a shallow cup. It closes and opens around `foot`. */
function flower(sheet: Sheet, foot: Vec3, at: Vec3, face: Vec3, out: Vec3, size: number, light: number, turn: number, late: number): void {
  const [a, b] = [sideOf(face), cross(sideOf(face), face)];
  const put = (point: Vec3, color: Vec3) => {
    const v = sheet.put(point, out, scale(color, light));
    sheet.bark(v, ...foot, -late);
    return v;
  };
  const middle = put(at, HEART);
  const spoke = (angle: number, far: number, lift: number): Vec3 => along(along(along(at, a, Math.cos(angle) * far), b, Math.sin(angle) * far), face, lift);
  for (let i = 0; i < 5; i++) {
    const angle = turn + i * 1.2566;
    const [left, tip, right] = [put(spoke(angle - 0.5, size * 0.78, size * 0.2), PETAL), put(spoke(angle, size, size * 0.3), RIM), put(spoke(angle + 0.5, size * 0.78, size * 0.2), PETAL)];
    sheet.triangle(middle, left, tip);
    sheet.triangle(middle, tip, right);
  }
}

/** Needles that stand together on a twig, up and ahead. Below it there are none, as growers pluck them. */
function needles(sheet: Sheet, at: Vec3, forward: Vec3, angle: number, out: Vec3, size: number, r: number, old: number, light: number, fan: number, drift: number, count: number): void {
  const side = sideOf(forward);
  const over = cross(side, forward);
  for (let k = 0; k < count; k++) {
    // From one side over the top to the other.
    const turn = ((angle * 0.318 + k / count) % 1) * Math.PI * 1.24 - 0.38;
    const beside = add(scale(side, Math.cos(turn)), scale(over, Math.sin(turn)));
    const way = unit(add(along(scale(forward, lerp(0.35, 1, fan)), beside, 0.95), [0, 0.16, 0]));
    needle(sheet, along(at, beside, r * 0.7), way, out, size * lerp(0.8, 1.12, (drift * 7 + k * 0.37) % 1), old, light * lerp(0.86, 1.14, (fan * 5 + k * 0.61) % 1), drift * 6 + k * 2);
  }
}
/** One needle, which is a single thin triangle. */
function needle(sheet: Sheet, at: Vec3, way: Vec3, out: Vec3, size: number, old: number, light: number, roll: number): void {
  const [a, b] = [sideOf(way), cross(sideOf(way), way)];
  const wide = along(scale(a, Math.cos(roll)), b, Math.sin(roll) * 0.6);
  const half = 0.0016 + size * 0.018;
  const [foot, tip] = [mix(YOUNG, NEEDLE, old), mix(YOUNG_TIP, NEEDLE_TIP, old)];
  const color = scale(foot, light);
  const corners = [sheet.put(along(at, wide, -half), out, color), sheet.put(along(at, wide, half), out, color), sheet.put(along(at, way, size), add(out, scale(way, 0.35)), scale(tip, light))] as const;
  // Snow stays on them.
  for (const v of corners) sheet.bark(v, 0, 1, 0, 0);
  const facing = dot(cross(scale(wide, 2 * half), way), out);
  if (facing >= 0) sheet.triangle(corners[0], corners[1], corners[2]);
  else sheet.triangle(corners[1], corners[0], corners[2]);
}

/** A tip that came to rest ends in a brush of needles, and in spring in a candle. */
function drawTip(sheet: Sheet, limb: Limb, now: number, habit: Habit, crown: Crown): void {
  const { length, cutAt, seed, order, finer, small } = limb;
  if (cutAt !== undefined || length < 0.02) return;
  const grown = ease(1, 8, (now - passed(limb, length * 0.985)) / DAY_MS);
  if (grown === 0) return;
  const random = createRandom(deriveSeed(seed, 5));
  const [forward, at] = [forwardAt(limb, length), pointAt(limb, length)];
  sheet.from = length;
  const from: Vec3 = [(at[0] - crown.at[0]) / crown.wide, (at[1] - crown.at[1]) / crown.high, (at[2] - crown.at[2]) / crown.wide];
  const light = lerp(0.62, 1.1, clamp(Math.hypot(...from) * 0.75 + from[1] * 0.3));
  const out = add(scale(unit([from[0], from[1] + 0.25, from[2]]), 0.7), [0, 1.1, 0]);
  const [side, over] = [sideOf(forward), cross(sideOf(forward), forward)];
  const long = habit.leaf.long * small.by * grown;
  // On a tree that was clipped for long there are many more tips, and each needs less.
  const count = finer > 0 ? 4 : order === 3 ? 7 : 10;
  for (let k = 0; k < count; k++) {
    const angle = k * GOLDEN + random();
    const beside = add(scale(side, Math.cos(angle)), scale(over, Math.sin(angle)));
    const way = unit(add(along(forward, beside, lerp(0.3, 1.1, random())), [0, 0.3, 0]));
    if (way[1] < -0.2) continue;
    needle(sheet, at, way, out, long * lerp(0.75, 1.1, random()), 1, light * lerp(0.9, 1.25, random()), k);
  }
  // Candles stand upright, those at the top the longest.
  const late = random();
  const high = lerp(0.03, 0.055, random()) * (order === 3 ? 0.75 : 1) * lerp(0.8, 1.3, clamp(from[1] * 0.5 + 0.5)) * grown;
  const up = unit(add(scale(forward, 0.45), [0, 1, 0]));
  const [a, b] = [sideOf(up), cross(sideOf(up), up)];
  const ring = (s: number, wide: number, color: Vec3) =>
    [0, 1, 2].map((k) => {
      const way = add(scale(a, Math.cos(k * 2.094)), scale(b, Math.sin(k * 2.094)));
      const v = sheet.put(along(along(at, up, high * s), way, wide), way, scale(color, light));
      sheet.bark(v, ...at, -0.01 - 0.99 * late);
      return v;
    });
  sheet.join(ring(0, 0.0046, CANDLE), ring(1, 0.0014, CANDLE_TIP));
}

/** A small leaf, folded along its middle: from its foot along `w`, facing `f`, and shaded by `o`. `late` says when its turn comes, if it has any. */
function leaf(sheet: Sheet, x: number, y: number, z: number, wx: number, wy: number, wz: number, fx: number, fy: number, fz: number, ox: number, oy: number, oz: number, size: number, old: number, light: number, late = 0): void {
  const [sx, sy, sz] = [fy * wz - fz * wy, fz * wx - fx * wz, fx * wy - fy * wx];
  const [mid, far, wide, lift, drop] = [size * 0.5, size, size * 0.4, size * 0.08, size * -0.1];
  const [tx, ty, tz] = [x + wx * far + fx * drop, y + wy * far + fy * drop, z + wz * far + fz * drop];
  const [r, g, b] = [lerp(YOUNG[0], DEEP[0], old) * light, lerp(YOUNG[1], DEEP[1], old) * light, lerp(YOUNG[2], DEEP[2], old) * light];
  const [tr, tg, tb] = [lerp(YOUNG_TIP[0], DEEP_TIP[0], old) * light, lerp(YOUNG_TIP[1], DEEP_TIP[1], old) * light, lerp(YOUNG_TIP[2], DEEP_TIP[2], old) * light];
  for (let hand = -1; hand <= 1; hand += 2) {
    const [ex, ey, ez] = [x + wx * mid + sx * hand * wide + fx * lift, y + wy * mid + sy * hand * wide + fy * lift, z + wz * mid + sz * hand * wide + fz * lift];
    const [nx, ny, nz] = [ox - sx * hand * 0.3, oy - sy * hand * 0.3, oz - sz * hand * 0.3];
    const a = sheet.vertex(x, y, z, nx, ny, nz, r, g, b);
    const c = sheet.vertex(ex, ey, ez, nx, ny, nz, (r + tr) / 2, (g + tg) / 2, (b + tb) / 2);
    const d = sheet.vertex(tx, ty, tz, nx, ny, nz, tr, tg, tb);
    if (late > 0) for (const v of [a, c, d]) sheet.bark(v, x, y, z, -late);
    // It is thin, so facing any other way than it is shaded would light the wrong side.
    const [ux, uy, uz, vx, vy, vz] = [ex - x, ey - y, ez - z, tx - x, ty - y, tz - z];
    if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz >= 0) sheet.triangle(a, c, d);
    else sheet.triangle(a, d, c);
  }
}

/** The outline of a maple leaf around its middle, from one side to the other: how far to the side, how far ahead and how far down the tips hang. */
export const LOBES: readonly (readonly [aside: number, ahead: number, down: number])[] = [
  [-0.33, -0.16, 0.05], [-0.15, 0.02, 0], [-0.5, 0.24, 0.1], [-0.13, 0.17, 0], [0, 0.72, 0.13], [0.13, 0.17, 0], [0.5, 0.24, 0.1], [0.15, 0.02, 0], [0.33, -0.16, 0.05],
];
/** The middle is this far from the wood, on a stalk too thin to draw. */
const STALK = 0.3;

/** A leaf with five pointed lobes. `late` says when its turn comes to open, to redden and to fall. */
function lobed(sheet: Sheet, x: number, y: number, z: number, wx: number, wy: number, wz: number, fx: number, fy: number, fz: number, ox: number, oy: number, oz: number, size: number, old: number, light: number, late: number): void {
  const [sx, sy, sz] = [fy * wz - fz * wy, fz * wx - fx * wz, fx * wy - fy * wx];
  const [mx, my, mz] = [x + wx * STALK * size, y + wy * STALK * size, z + wz * STALK * size];
  const [r, g, b] = [lerp(YOUNG[0], MAPLE[0], old) * light, lerp(YOUNG[1], MAPLE[1], old) * light, lerp(YOUNG[2], MAPLE[2], old) * light];
  const [tr, tg, tb] = [lerp(YOUNG_TIP[0], MAPLE_TIP[0], old) * light, lerp(YOUNG_TIP[1], MAPLE_TIP[1], old) * light, lerp(YOUNG_TIP[2], MAPLE_TIP[2], old) * light];
  const middle = sheet.vertex(mx, my, mz, ox, oy, oz, r, g, b);
  sheet.bark(middle, x, y, z, -late);
  // It faces the way it is shaded, or the light would fall on the wrong side.
  const turned = ox * fx + oy * fy + oz * fz < 0;
  for (let i = 0; i < LOBES.length; i++) {
    const [aside, ahead, down] = LOBES[i]!;
    const [a, h, d] = [aside * size, ahead * size, down * size];
    const tip = i % 2 === 0;
    const v = sheet.vertex(mx + sx * a + wx * h - fx * d, my + sy * a + wy * h - fy * d, mz + sz * a + wz * h - fz * d, ox + sx * aside * 0.5, oy + sy * aside * 0.5, oz + sz * aside * 0.5, tip ? tr : r, tip ? tg : g, tip ? tb : b);
    sheet.bark(v, x, y, z, -late);
    if (i === 0) continue;
    if (turned) sheet.triangle(middle, v, v - 1);
    else sheet.triangle(middle, v - 1, v);
  }
}
