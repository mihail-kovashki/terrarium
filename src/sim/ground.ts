import { floatingFoot } from "./floating";
import { footprintOf } from "./footprints";
import { fitPlacement, restingHeight, tiltedUp, tiltOf, type Item, type Placement, type StiffKind } from "./items";
import type { Shape, Vec3 } from "./shapes/shape";
import { soilHeight, type Soil } from "./soil";
import { CELL as SOIL_CELL, FINE_CELL as CELL, fineGrid, FLOOR, fromCore, innerRadiusAt, pullIn, type Vessel } from "./vessel";

/**
 * What plants grow over: the soil, and the tops of the rocks and wood lying on
 * it. It always follows from where things are, so it is never saved.
 */
export interface Ground {
  soil: Soil;
  /** How far things rise above the soil, on the finer grid of the vessel. Absent when there are none. */
  lift?: Float32Array | undefined;
  /** For plants that stand and don't climb: the same without the steep sides filled in, and with the soil under arches. */
  bare?: Float32Array | undefined;
  /** Level ground at this height everywhere, in place of all the rest. */
  level?: number | undefined;
  /** The foot of a plant that climbs: its ground rises from here no more steeply than plants can follow. */
  root?: { x: number; y: number; z: number } | undefined;
  /** How well moss carries something with a foot this wide, from 0 to 1. Moss lies on the filled-in slopes. */
  moss?: ((x: number, z: number, foot: number) => number) | undefined;
  /** How high water stands, for things that float. */
  water?: number | undefined;
}

/**
 * The ground as a plant that stands on its own foot feels it. Beside a rock it
 * stands on the soil, and on top of one it stands level. Only plants that cling
 * follow the slopes in between.
 */
export function footing(ground: Ground, { x, z }: Placement): Ground {
  if (!ground.bare) return ground;
  const raised = standsAt(ground, x, z);
  return raised - soilHeight(ground.soil, x, z) < 0.012 ? { soil: ground.soil } : { soil: ground.soil, level: raised };
}

/**
 * The ground as a climbing plant with one foot feels it, such as a fern. The
 * filled-in side of a tall stone is mostly air, so the foot stands on what is
 * really there and the plant leans up the slope from that. Moss is really there.
 */
export function rooted(ground: Ground, { x, z, scale }: Placement, foot: number): Ground {
  if (!ground.bare) return ground;
  const y = standsAt(ground, x, z);
  const air = groundHeight(ground, x, z) - y;
  // Most plants stand clear of anything steep.
  if (air < 0.012) return ground;
  const moss = ground.moss?.(x, z, foot * scale) ?? 0;
  return moss === 1 ? ground : { ...ground, root: { x, y: y + air * moss, z } };
}

/** Beyond this, the corners of one square of the grid lie on two different things. */
const EDGE = 0.25;

/** How high a foot stands. At the edge of something tall that is on top of it or beside it, never halfway up. */
function standsAt({ soil, bare }: Ground, x: number, z: number): number {
  const lift = bare!;
  const { half } = soil.vessel;
  const { columns, rows } = fineGrid(soil.vessel);
  const c = Math.floor(Math.min(Math.max((x + half.x) / CELL, 0), columns - 1.001));
  const r = Math.floor(Math.min(Math.max((z + half.z) / CELL, 0), rows - 1.001));
  const at = r * columns + c;
  const corners = [lift[at]!, lift[at + 1]!, lift[at + columns]!, lift[at + columns + 1]!];
  if (Math.max(...corners) - Math.min(...corners) < EDGE) return groundHeight({ soil, lift }, x, z);
  return soilHeight(soil, x, z) + lift[fineAt(soil.vessel, x, z)]!;
}

/** A finer grid over the soil, with nothing on it yet. */
export function emptyLift(vessel: Vessel): Float32Array {
  const { columns, rows } = fineGrid(vessel);
  return new Float32Array(columns * rows);
}

/** The point of that grid nearest to a spot. */
export function fineAt(vessel: Vessel, x: number, z: number): number {
  const { columns, rows } = fineGrid(vessel);
  const near = (value: number, count: number) => Math.min(Math.max(Math.round(value / CELL), 0), count - 1);
  return near(z + vessel.half.z, rows) * columns + near(x + vessel.half.x, columns);
}

/**
 * What one can walk through. Under one of these this high, plants stand on the
 * soil below it and not on top. Everything else keeps them on top, also where
 * stones are piled up over a gap, so that planted jars open as they were left.
 */
const ARCHES: ReadonlySet<string> = new Set([
  "ornament-arch-broken",
  "ornament-gate-red",
  "ornament-whale-ribs",
  "rock-limestone-arch",
  "rock-sandstone-arch",
]);
const HEADROOM = 0.3;

/** Plants reach a steep side by climbing at most this steeply, because no plant clings to a wall. */
const CLIMB = 1.8;
/** The filled-in slopes are up to this much steeper, because the grid goes only eight ways and lies on uneven soil. */
const SLACK = 1.15;

/** How stiff things lie on a slope: how far out they touch the ground, and how much they lean with it. */
const STANCES: Record<StiffKind, { x: number; z: number; lean: number; sink: number }> = {
  rock: { x: 0.2, z: 0.18, lean: 0.7, sink: 0.02 },
  wood: { x: 0.42, z: 0.08, lean: 1, sink: 0.015 },
  ornament: { x: 0.12, z: 0.12, lean: 0.6, sink: 0.012 },
};

/** Those that keep their balance and stand upright on any slope. Whoever lies down or sits on a stone does as the ground does, or would hang over the lower side. */
const UPRIGHT = /^ornament-(frog|hedgehog|mouse)-(?!asleep$|reading$)/;

/** Something tall stays upright on a slope, where something low lies along it. */
function stanceOf({ kind, model }: Pick<Item, "kind" | "model">) {
  const stance = Object.hasOwn(STANCES, kind) ? STANCES[kind as StiffKind] : undefined;
  const footprint = footprintOf(model);
  if (!stance || !footprint) return stance;
  const [x, z] = footprint.base;
  // Their soles are made to go a little into the ground. Any deeper, and the feet would be gone.
  if (UPRIGHT.test(model ?? "")) return { ...stance, x, z, lean: 0, sink: 0 };
  return { ...stance, x, z, lean: Math.min(stance.lean, (0.9 * Math.min(x, z)) / footprint.height) };
}

/** How something stiff lies: its height, and which way its top points before it is turned. */
export interface Pose {
  y: number;
  up: Vec3;
  /** It floats on water. */
  afloat?: boolean;
}

export function restingPose(soil: Soil, item: Item): Pose {
  const stance = stanceOf(item);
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

/** The thing as it rests and as others rest on it, which for an improved model is its first shape. */
const resting = (thing: Thing): Thing => (thing.shape.lying ? { ...thing, shape: thing.shape.lying } : thing);

/** How the stiff things in a jar lie, on the soil and on each other. */
export interface Layout {
  poses: Map<number, Pose>;
  /** What plants grow over, with the steep sides filled in. */
  ground: Ground;
  /** The bare tops of everything, for one more thing to rest on. */
  tops: Ground;
  /** What reaches through the glass where the jar narrows, and how far. */
  outside: Map<number, Overreach>;
}

/** Sets things down one after the other, each on the soil and on whatever came before it. */
export function layOut(soil: Soil, things: readonly Thing[], water?: number): Layout {
  const poses = new Map<number, Pose>();
  const outside = new Map<number, Overreach>();
  if (things.length === 0) return { poses, ground: { soil }, tops: { soil, water }, outside };
  const lift = emptyLift(soil.vessel);
  const gap = emptyLift(soil.vessel).fill(Infinity);
  const tops = { soil, lift, water };
  // The height of the soil under each point of the grid, once something was found above it.
  const soils = new Float64Array(lift.length).fill(NaN);
  for (const one of things) {
    const thing = resting(one);
    const pose = settledPose(tops, thing);
    poses.set(thing.item.id, pose);
    const points = laid(thing.shape, thing.item, pose);
    const over = overreach(soil.vessel, points, thing.item);
    if (over) outside.set(thing.item.id, over);
    if ((thing.item.lift > 0 || pose.afloat) && floats(tops, points)) continue;
    raise(lift, soil, points, thing.shape.indices, gap, ARCHES.has(thing.item.model ?? ""), soils);
  }
  const filled = lift.slice();
  slope(filled, soil.vessel);
  const bare = lift.map((height, at) => (gap[at]! > HEADROOM ? 0 : height));
  return { poses, ground: { soil, lift: filled, bare }, tops, outside };
}

/** Whether something was lifted well clear of what is below it, so that nothing rests on it or grows up to it. */
function floats(tops: Ground, points: Float32Array): boolean {
  for (let i = 0; i < points.length; i += 3) {
    if (points[i + 1]! - groundHeight(tops, points[i]!, points[i + 2]!) < 0.12) return false;
  }
  return true;
}

/** How far something reaches through the glass, and the step that would bring that part back inside. */
interface Overreach {
  by: number;
  x: number;
  z: number;
}

/** Reaching this far into the glass does not show. */
const UNSEEN = 0.004;

/**
 * Looks only at the narrowing part of the jar. Further down, `fitPlacement`
 * keeps things inside by the ground they cover, unless they are tipped over.
 */
function overreach(vessel: Vessel, points: Float32Array, { tilt }: Item): Overreach | undefined {
  const { innerRadius, rim, shoulder } = vessel;
  let worst: Overreach | undefined;
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i]!, points[i + 1]!, points[i + 2]!];
    if (y <= shoulder && !tilt) continue;
    // It is open at the top, so what stands out of it only has to clear the neck.
    const wall = y <= shoulder ? innerRadius : innerRadiusAt(vessel, Math.min(y, rim));
    const by = fromCore(vessel, x, z) - wall;
    if (by <= (worst?.by ?? UNSEEN)) continue;
    const [inX, inZ] = pullIn(vessel, x, z, wall);
    worst = { by, x: inX - x, z: inZ - z };
  }
  return worst;
}

/** Where to look when stepping inwards leads nowhere: across the jar, from the wanted spot to the far side. */
const ACROSS = [0.75, 0.5, 0.25, 0, -0.35, -0.7];

/** Moves a placement inwards until `check` finds nothing outside. Undefined when there is no room, or `check` says so. */
function moveInside(
  vessel: Vessel,
  { kind, model }: Item,
  wanted: Placement,
  check: (place: Placement) => Overreach | "no room" | undefined,
): Placement | undefined {
  const start = fitPlacement(vessel, kind, wanted, model);
  let place = start;
  for (let round = 0; round < (wanted.tilt ? 16 : 8); round++) {
    const over = check(place);
    if (!over) return place;
    if (over === "no room") return undefined;
    place = fitPlacement(vessel, kind, { ...place, x: place.x + over.x * 1.05, z: place.z + over.z * 1.05 }, model);
  }
  for (const part of ACROSS) {
    place = fitPlacement(vessel, kind, { ...start, x: start.x * part, z: start.z * part }, model);
    if (!check(place)) return place;
  }
  return undefined;
}

/** The nearest placement to the one asked for at which something lies on top of the rest and inside the glass. */
export function placeOnTop(tops: Ground, thing: Thing, wanted: Placement): Placement | undefined {
  const { item, shape } = resting(thing);
  const { vessel } = tops.soil;
  return moveInside(vessel, item, slideOff(tops, { item, shape }, wanted), (place) => {
    const moved = { ...item, ...place };
    return overreach(vessel, laid(shape, moved, settledPose(tops, { item: moved, shape })), moved);
  });
}

/**
 * The same for something that others may be resting on, which must not be pushed
 * through the glass either. Gives back how everything lies then, because that
 * takes a while to work out.
 */
export function placeAmong(
  before: Layout,
  things: readonly Thing[],
  id: number,
  wanted: Placement,
): { place: Placement; things: Thing[]; layout: Layout } | undefined {
  const thing = things.find(({ item }) => item.id === id);
  if (!thing) return undefined;
  let moved: Thing[] = [];
  let layout = before;
  const place = moveInside(before.ground.soil.vessel, thing.item, wanted, (next) => {
    moved = things.map((other) => (other === thing ? { ...thing, item: { ...thing.item, ...next } } : other));
    layout = layOut(before.ground.soil, moved, before.tops.water);
    return pushesOut(before, layout, id) ? "no room" : layout.outside.get(id);
  });
  return place && { place, things: moved, layout };
}

/** How close to a surface counts as touching it. */
const TOUCHING = 0.02;
/** A thing stands firm with its middle this far outside what it stands on, because a stone is never quite a stone's outline. */
const BALANCE = 0.05;
const SLIDE = 0.06;
const FURTHEST_SLIDE = 0.9;

/**
 * What is put down on the shoulder of a rock slides off it, away from what it
 * leans on, until something is under its middle. If the glass stops it first,
 * it stays where it was asked for.
 */
function slideOff(tops: Ground, thing: Thing, wanted: Placement): Placement {
  // What the player tipped or lifted goes exactly where they put it.
  if (!tops.lift || wanted.tilt || wanted.lift !== 0) return wanted;
  const { vessel } = tops.soil;
  const { kind, model } = thing.item;
  let place = fitPlacement(vessel, kind, wanted, model);
  for (let gone = 0; gone < FURTHEST_SLIDE; gone += SLIDE) {
    const away = topples(tops, { ...thing, item: { ...thing.item, ...place } });
    if (!away) return place;
    const next = fitPlacement(vessel, kind, { ...place, x: place.x + away.x * SLIDE, z: place.z + away.z * SLIDE }, model);
    if (Math.hypot(next.x - place.x, next.z - place.z) < SLIDE / 4) break;
    place = next;
  }
  return wanted;
}

/** The way something would fall from where it comes to rest, or undefined when it stands firm. */
export function topples(tops: Ground, put: Thing): { x: number; z: number } | undefined {
  const thing = resting(put);
  const pose = settledPose(tops, thing);
  const { item, shape } = thing;
  const points = laid({ ...shape, positions: underside(shape) }, item, pose);
  const touching: [x: number, z: number][] = [];
  let raised = false;
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i]!, points[i + 1]!, points[i + 2]!];
    if (y - groundHeight(tops, x, z) > TOUCHING) continue;
    touching.push([x, z]);
    raised ||= groundHeight(tops, x, z) - soilHeight(tops.soil, x, z) > TOUCHING;
  }
  if (!raised) return undefined;
  const half = shapeTop(shape) * 0.45 * item.scale;
  const [cos, sin] = [Math.cos(item.turn), Math.sin(item.turn)];
  const [ux, , uz] = pose.up;
  const middle = [item.x + (ux * cos + uz * sin) * half, item.z + (uz * cos - ux * sin) * half] as const;
  // It falls towards the side on which nothing is under it.
  let [bestX, bestZ, widest] = [0, 0, BALANCE * item.scale];
  for (let i = 0; i < 24; i++) {
    const [dx, dz] = [Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)];
    const reach = Math.max(...touching.map(([x, z]) => (x - middle[0]) * dx + (z - middle[1]) * dz));
    if (-reach > widest) [bestX, bestZ, widest] = [dx, dz, -reach];
  }
  return widest > BALANCE * item.scale ? { x: bestX, z: bestZ } : undefined;
}

/** Somewhere near the middle for something new, however full the jar is. */
export function findRoom(tops: Ground, thing: Thing): Placement | undefined {
  for (const distance of [0, 0.3, 0.6, 0.9]) {
    for (let i = 0; i < (distance ? 8 : 1); i++) {
      const angle = (i / 8) * Math.PI * 2;
      const [x, z] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
      const place = placeOnTop(tops, thing, { ...thing.item, x, z });
      if (place) return place;
    }
  }
  return undefined;
}

/** Whether a change pushes anything further through the glass than it was. What already reached through may stay. */
export function pushesOut(before: Layout, after: Layout, except?: number): boolean {
  for (const [id, { by }] of after.outside) {
    if (id !== except && by > (before.outside.get(id)?.by ?? 0) + UNSEEN) return true;
  }
  return false;
}

/** The furthest something leans when it rests on other things, in radians. */
const MOST_LEAN = 0.8;

/** How a thing lies in the end: at rest or tipped over, and then lifted or buried by as much as the player chose. */
export function settledPose(tops: Ground, put: Thing): Pose {
  const thing = resting(put);
  const { lift } = thing.item;
  const pose = afloat(tops, thing) ?? restOn(tops, thing);
  if (lift === 0) return pose;
  // Nothing is buried so deep that it would come out under the jar.
  const { scale } = thing.item;
  const [ux, uy, uz] = pose.up;
  let lowest = 0;
  const points = scattered(thing.shape);
  for (let i = 0; i < points.length; i += 3) {
    lowest = Math.min(lowest, uy * points[i + 1]! - ux * points[i]! - uz * points[i + 2]!);
  }
  return { ...pose, y: Math.max(pose.y + lift, Math.min(pose.y, FLOOR + 0.02 - lowest * scale)) };
}

/** Something that floats lies level on the water, unless it would touch the ground or a rock below. */
function afloat(tops: Ground, { item, shape }: Thing): Pose | undefined {
  const foot = floatingFoot(item, tops.water);
  if (foot === undefined || item.tilt) return undefined;
  const pose: Pose = { y: foot, up: [0, 1, 0], afloat: true };
  const points = laid(shape, item, pose);
  for (let i = 0; i < points.length; i += 3) {
    if (points[i + 1]! < groundHeight(tops, points[i]!, points[i + 2]!)) return undefined;
  }
  return pose;
}

/**
 * How a thing comes to rest. On bare soil it lies as the soil does. On other
 * things it tips to where its middle is lowest, without passing through them.
 */
function restOn(tops: Ground, { item, shape }: Thing): Pose {
  const onSoil = restingPose(tops.soil, item);
  const { lift } = tops;
  if (!lift && !item.tilt) return onSoil;
  // Whatever way it is tipped, any part of it can come to be underneath.
  const points = item.tilt ? scattered(shape) : underside(shape);
  const { x, z, turn, scale } = item;
  const cos = Math.cos(turn) * scale;
  const sin = Math.sin(turn) * scale;
  const sink = (stanceOf(item)?.sink ?? 0) * scale;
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

  if (item.tilt) {
    const up = tiltedUp(item.tilt);
    return { y: drop(up), up };
  }

  const flat = onSoil.up;
  const y = drop(flat);
  if (!touching) return onSoil;
  if (UPRIGHT.test(item.model ?? "")) return { y, up: flat };

  const middle = shapeMiddle(points) * scale;
  const pose = (a: number, b: number): Pose & { middle: number } => {
    const up = tiltedUp([a, b]);
    const y = drop(up);
    return { y, up, middle: y + up[1] * middle };
  };
  let [a, b] = tiltOf(flat);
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

const scatters = new WeakMap<Shape, Float32Array>();

/** Points all over a shape, one for each small cube of space it passes through. */
function scattered(shape: Shape): Float32Array {
  const known = scatters.get(shape);
  if (known) return known;
  const kept = new Map<string, number>();
  const { positions } = shape;
  for (let i = 0; i < positions.length; i += 3) {
    const cube = [0, 1, 2].map((axis) => Math.round(positions[i + axis]! / 0.05)).join();
    // The point furthest from the middle stands for the rest.
    const size = (at: number) => Math.hypot(positions[at]!, positions[at + 1]! - 0.2, positions[at + 2]!);
    const other = kept.get(cube);
    if (other === undefined || size(i) > size(other)) kept.set(cube, i);
  }
  const points = new Float32Array(kept.size * 3);
  [...kept.values()].forEach((i, at) => points.set(positions.subarray(i, i + 3), at * 3));
  scatters.set(shape, points);
  return points;
}

function shapeTop({ positions }: Shape): number {
  let highest = 0;
  for (let i = 1; i < positions.length; i += 3) highest = Math.max(highest, positions[i]!);
  return highest;
}

/** Roughly how high the middle of a thing is above its foot. */
function shapeMiddle(points: Float32Array): number {
  let highest = 0;
  for (let i = 1; i < points.length; i += 3) highest = Math.max(highest, points[i]!);
  return highest;
}

export function groundHeight(ground: Ground, x: number, z: number): number {
  const { soil, lift, level, root } = ground;
  if (level !== undefined) return level;
  if (root) {
    const highest = root.y + Math.hypot(x - root.x, z - root.z) * CLIMB * SLACK;
    return Math.max(Math.min(groundHeight({ soil, lift }, x, z), highest), soilHeight(soil, x, z));
  }
  const height = soilHeight(soil, x, z);
  if (!lift) return height;
  const { half } = soil.vessel;
  const { columns, rows } = fineGrid(soil.vessel);
  const column = Math.min(Math.max((x + half.x) / CELL, 0), columns - 1.001);
  const row = Math.min(Math.max((z + half.z) / CELL, 0), rows - 1.001);
  const c = Math.floor(column);
  const r = Math.floor(row);
  const [u, v] = [column - c, row - r];
  const at = r * columns + c;
  return (
    height +
    (lift[at]! * (1 - u) + lift[at + 1]! * u) * (1 - v) +
    (lift[at + columns]! * (1 - u) + lift[at + columns + 1]! * u) * v
  );
}

/**
 * The same as `groundHeight`, for asking about one ground thousands of times.
 * Beyond the glass, the ground carries on as high as it is there.
 */
export function heightsOf(ground: Ground): (x: number, z: number) => number {
  const { soil, lift, level, root } = ground;
  const { vessel, heights } = soil;
  const { core, half, innerRadius } = vessel;
  const { columns, rows } = vessel.grid;
  const [lastColumn, lastRow] = [columns - 1.001, rows - 1.001];
  const { columns: fineColumns, rows: fineRows } = fineGrid(vessel);
  const [lastFineColumn, lastFineRow] = [fineColumns - 1.001, fineRows - 1.001];
  // Clearly inside, there is no need for the exact distance.
  const inside = (innerRadius - 1e-6) ** 2;
  return (x, z) => {
    const outX = x - Math.min(Math.max(x, -core.x), core.x);
    const outZ = z - Math.min(Math.max(z, -core.z), core.z);
    if (outX * outX + outZ * outZ > inside && fromCore(vessel, x, z) > innerRadius) [x, z] = pullIn(vessel, x, z, innerRadius);
    if (level !== undefined) return level;

    const column = Math.min(Math.max((x + half.x) / SOIL_CELL, 0), lastColumn);
    const row = Math.min(Math.max((z + half.z) / SOIL_CELL, 0), lastRow);
    const c = Math.floor(column);
    const r = Math.floor(row);
    const u = column - c;
    const v = row - r;
    const at = r * columns + c;
    const height =
      (heights[at]! * (1 - u) + heights[at + 1]! * u) * (1 - v) +
      (heights[at + columns]! * (1 - u) + heights[at + columns + 1]! * u) * v;

    let raised = height;
    if (lift) {
      const fineColumn = Math.min(Math.max((x + half.x) / CELL, 0), lastFineColumn);
      const fineRow = Math.min(Math.max((z + half.z) / CELL, 0), lastFineRow);
      const fc = Math.floor(fineColumn);
      const fr = Math.floor(fineRow);
      const fu = fineColumn - fc;
      const fv = fineRow - fr;
      const near = fr * fineColumns + fc;
      raised =
        height +
        (lift[near]! * (1 - fu) + lift[near + 1]! * fu) * (1 - fv) +
        (lift[near + fineColumns]! * (1 - fu) + lift[near + fineColumns + 1]! * fu) * fv;
    }
    if (!root) return raised;
    const highest = root.y + Math.hypot(x - root.x, z - root.z) * CLIMB * SLACK;
    return Math.max(Math.min(raised, highest), height);
  };
}

/** Whether the ground within `reach` of a spot is the same in both. */
export function sameGround(a: Ground, b: Ground, x: number, z: number, reach: number): boolean {
  if (a === b) return true;
  if (a.soil !== b.soil) return false;
  if (a.lift === b.lift) return true;
  const { half } = a.soil.vessel;
  const { columns, rows } = fineGrid(a.soil.vessel);
  const left = Math.max(Math.floor((x - reach + half.x) / CELL), 0);
  const right = Math.min(Math.ceil((x + reach + half.x) / CELL), columns - 1);
  const back = Math.max(Math.floor((z - reach + half.z) / CELL), 0);
  const front = Math.min(Math.ceil((z + reach + half.z) / CELL), rows - 1);
  for (let row = back; row <= front; row++) {
    for (let at = row * columns + left; at <= row * columns + right; at++) {
      if ((a.lift?.[at] ?? 0) !== (b.lift?.[at] ?? 0)) return false;
      // A stone under an arch changes only this one.
      if ((a.bare?.[at] ?? 0) !== (b.bare?.[at] ?? 0)) return false;
    }
  }
  return true;
}

/** A shape's points where they are in the jar: leaned, turned, sized and set down. */
export function laid({ positions }: Shape, { x, z, turn, scale }: Item, { y, up }: Pose): Float32Array {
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

/**
 * Raises the grid to the top of a shape, triangle by triangle. `gap` is lowered
 * to how far its underside is above the soil, or to nothing when it is not
 * `open`. `soils` remembers the soil's height at each point from shape to shape.
 */
export function raise(
  lift: Float32Array,
  soil: Soil,
  points: Float32Array,
  indices: Uint32Array,
  gap?: Float32Array,
  open = false,
  soils = new Float64Array(lift.length).fill(NaN),
): void {
  const { half } = soil.vessel;
  const { columns, rows } = fineGrid(soil.vessel);
  // Where each point is on the grid. Every one belongs to several triangles.
  const count = points.length / 3;
  const across = new Float64Array(count);
  const deep = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    across[i] = (points[i * 3]! + half.x) / CELL;
    deep[i] = (points[i * 3 + 2]! + half.z) / CELL;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]!;
    const b = indices[i + 1]!;
    const c = indices[i + 2]!;
    const ax = across[a]!;
    const bx = across[b]!;
    const cx = across[c]!;
    const az = deep[a]!;
    const bz = deep[b]!;
    const cz = deep[c]!;
    const left = Math.max(Math.ceil(Math.min(ax, bx, cx)), 0);
    const right = Math.min(Math.floor(Math.max(ax, bx, cx)), columns - 1);
    // Most triangles are so small that they lie between the points of the grid.
    if (left > right) continue;
    const back = Math.max(Math.ceil(Math.min(az, bz, cz)), 0);
    const front = Math.min(Math.floor(Math.max(az, bz, cz)), rows - 1);
    if (back > front) continue;
    const [abx, abz, acx, acz] = [bx - ax, bz - az, cx - ax, cz - az];
    const area = abx * acz - acx * abz;
    if (Math.abs(area) < 1e-9) continue;
    const ay = points[a * 3 + 1]!;
    const by = points[b * 3 + 1]!;
    const cy = points[c * 3 + 1]!;
    for (let r = back; r <= front; r++) {
      for (let q = left; q <= right; q++) {
        const v = ((q - ax) * acz - acx * (r - az)) / area;
        const w = (abx * (r - az) - (q - ax) * abz) / area;
        if (v < -1e-6 || w < -1e-6 || v + w > 1 + 1e-6) continue;
        const top = ay * (1 - v - w) + by * v + cy * w;
        const at = r * columns + q;
        let below = soils[at]!;
        if (Number.isNaN(below)) below = soils[at] = soilHeight(soil, q * CELL - half.x, r * CELL - half.z);
        const above = top - below;
        if (above > lift[at]!) lift[at] = above;
        if (gap) gap[at] = open ? Math.min(gap[at]!, above) : 0;
      }
    }
  }
}

/** Fills in the foot of every steep side, sweeping once each way. */
function slope(lift: Float32Array, vessel: Vessel): void {
  const { columns, rows } = fineGrid(vessel);
  const near = CLIMB * CELL;
  const far = near * Math.SQRT2;
  const sweep = (step: 1 | -1) => {
    const [firstRow, firstColumn] = step === 1 ? [0, 0] : [rows - 1, columns - 1];
    for (let i = 0; i < rows; i++) {
      const row = (firstRow + i * step) * columns;
      const before = row - step * columns;
      for (let j = 0; j < columns; j++) {
        const c = firstColumn + j * step;
        let highest = lift[row + c]!;
        if (j > 0) highest = Math.max(highest, lift[row + c - step]! - near);
        if (i > 0) {
          highest = Math.max(highest, lift[before + c]! - near);
          if (j > 0) highest = Math.max(highest, lift[before + c - step]! - far);
          if (j < columns - 1) highest = Math.max(highest, lift[before + c + step]! - far);
        }
        lift[row + c] = highest;
      }
    }
  };
  sweep(1);
  sweep(-1);
}
