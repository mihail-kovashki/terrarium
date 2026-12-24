import { DAY_MS } from "./growth";
import { wipeFurrows, type Spot } from "./rake";
import { pullIn, type Vessel } from "./vessel";

/** Where feet went over the ground once, or many times to and fro. */
export interface Trail {
  /** How old the jar was then, in milliseconds. A path that nobody uses grows over from there. */
  at: number;
  /** The places its middle went through, two numbers for each. */
  places: readonly number[];
}

/** Places are kept this exactly, so that saves are short. */
export const TRAIL_PRECISION = 1e3;
/** How far to the side feet wear the ground, at most. */
const REACH = 0.15;
/** How much one walk over it does. Three or four of them make a path, and many make it bare. */
const WALK = 0.42;
/** The steps in which wear is put down along the way. */
const STRIDE = 0.03;
/** Points closer together than this say nothing new. */
const STEP = 0.035;
/** Leaving out points moves the way by no more than this. */
const STRAIGHT = 0.008;
/** The path follows the hand at this distance, which takes the tremble out of it. */
const BEHIND = 0.05;
/** After this many days, most of what grows over a path has grown over it. */
const OVERGROWS = 24;

const round = (value: number) => Math.round(value * TRAIL_PRECISION) / TRAIL_PRECISION;

export const beginTrail = ({ x, z }: Spot, at: number): Trail => ({ at, places: [round(x), round(z)] });

/** Goes on towards the hand. Gives back the longer trail, or the same one when it did not get far enough. */
export function walkTo(vessel: Vessel, trail: Trail, hand: Spot): Trail {
  let [x, z] = [trail.places.at(-2)!, trail.places.at(-1)!];
  const places = [...trail.places];
  for (let i = 0; i < 200; i++) {
    const left = Math.hypot(hand.x - x, hand.z - z);
    if (left < BEHIND + STEP) break;
    [x, z] = pullIn(vessel, x + ((hand.x - x) / left) * STEP, z + ((hand.z - z) / left) * STEP, vessel.innerRadius - 0.02);
    places.push(round(x), round(z));
  }
  return places.length > trail.places.length ? { ...trail, places } : trail;
}

/** The place where a trail turned back the way it came, among those from `from` on, if there is one. */
export function turnIn({ places }: Trail, from: number): number | undefined {
  const count = places.length / 2;
  // Two steps there and two back, so that a trembling hand turns nobody round.
  for (let i = Math.max(from, 2); i + 2 < count; i++) {
    const [x, z] = [places[i * 2]!, places[i * 2 + 1]!];
    const [inX, inZ] = [x - places[i * 2 - 4]!, z - places[i * 2 - 3]!];
    const [outX, outZ] = [places[i * 2 + 4]! - x, places[i * 2 + 5]! - z];
    if (inX * outX + inZ * outZ < -0.5 * Math.hypot(inX, inZ) * Math.hypot(outX, outZ)) return i;
  }
  return undefined;
}

/** The same way with as few points as say it. */
export function straightened(trail: Trail): Trail {
  const { places } = trail;
  const count = places.length / 2;
  const keep = new Set([0, count - 1]);
  const between = (from: number, to: number) => {
    const [ax, az, bx, bz] = [places[from * 2]!, places[from * 2 + 1]!, places[to * 2]!, places[to * 2 + 1]!];
    const long = Math.hypot(bx - ax, bz - az);
    let [furthest, away] = [-1, STRAIGHT];
    for (let i = from + 1; i < to; i++) {
      const [x, z] = [places[i * 2]! - ax, places[i * 2 + 1]! - az];
      // Where it turned back, the end of the way is a point of its own.
      const along = long > 0 ? Math.min(Math.max((x * (bx - ax) + z * (bz - az)) / long ** 2, 0), 1) : 0;
      const off = Math.hypot(x - along * (bx - ax), z - along * (bz - az));
      if (off > away) [furthest, away] = [i, off];
    }
    if (furthest < 0) return;
    keep.add(furthest);
    between(from, furthest);
    between(furthest, to);
  };
  between(0, count - 1);
  return { ...trail, places: [...keep].sort((a, b) => a - b).flatMap((i) => [places[i * 2]!, places[i * 2 + 1]!]) };
}

/** What is left of the trails after the ground was worked on around a place. The same list when none came near. */
export function wipeTrails(trails: readonly Trail[], spot: Spot & { reach: number }): readonly Trail[] {
  let touched = false;
  const left = trails.flatMap((trail) => {
    // Points can be far apart, and what is wiped lies between them as well.
    const dense = strides(trail.places);
    const kept = wipeFurrows([dense], spot);
    if (kept.length === 1 && kept[0]!.length === dense.length) return [trail];
    touched = true;
    return kept.map((places) => straightened({ ...trail, places }));
  });
  return touched ? left : trails;
}

/** The way in steps of about a stride. */
function strides(places: readonly number[]): number[] {
  const steps = places.slice(0, 2);
  for (let i = 2; i < places.length; i += 2) {
    const [ax, az, bx, bz] = [places[i - 2]!, places[i - 1]!, places[i]!, places[i + 1]!];
    const count = Math.max(Math.round(Math.hypot(bx - ax, bz - az) / STRIDE), 1);
    for (let k = 1; k <= count; k++) steps.push(ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count);
  }
  return steps;
}

/** The size of a cell of the field. */
const FINE = 0.02;

export interface Trodden {
  columns: number;
  rows: number;
  /** Three numbers for each cell: how worn the ground is, from 0 to 1, and how that slopes in x and in z. */
  cells: Float32Array;
  /** Brings the field up to these trails in a jar of this age. Returns whether anything changed. Quick when the last one only grew. */
  follow(trails: readonly Trail[], age: number): boolean;
  /** How worn the ground is at a place. */
  at(x: number, z: number): number;
}

/** Works out what feet left behind, as a field over the whole ground. */
export function createTrodden(vessel: Vessel): Trodden {
  const { half } = vessel;
  const [columns, rows] = [Math.round((half.x * 2) / FINE), Math.round((half.z * 2) / FINE)];
  const cells = new Float32Array(columns * rows * 3);
  /** All the walking that was ever done over a cell, and when the last of it was. */
  const walked = new Float32Array(columns * rows);
  const last = new Float64Array(columns * rows);
  let drawn: readonly Trail[] = [];
  let time = -1;

  /** Feet never keep to one width. */
  const wide = (x: number, z: number) => REACH * (0.82 + 0.17 * Math.sin(x * 7.3 + z * 4.1 + 1) + 0.12 * Math.sin(z * 12.7 - x * 8.3 + 2));
  const tread = (x: number, z: number, at: number) => {
    const reach = wide(x, z);
    // So that one walk does the same however wide it is here.
    const share = (WALK * STRIDE) / (reach * (16 / 15));
    const [column, row] = [((x + half.x) / (half.x * 2)) * columns, ((z + half.z) / (half.z * 2)) * rows];
    const cellsOut = Math.ceil(reach / FINE);
    for (let j = Math.max(Math.floor(row) - cellsOut, 0); j <= Math.min(Math.floor(row) + cellsOut, rows - 1); j++) {
      for (let i = Math.max(Math.floor(column) - cellsOut, 0); i <= Math.min(Math.floor(column) + cellsOut, columns - 1); i++) {
        const away = Math.hypot(i + 0.5 - column, j + 0.5 - row) * FINE / reach;
        if (away >= 1) continue;
        const cell = j * columns + i;
        walked[cell]! += share * (1 - away * away) ** 2;
        last[cell] = Math.max(last[cell]!, at);
      }
    }
  };

  /** Edges grow over first and most, and the middle never quite does. */
  const shown = (cell: number, age: number): number => {
    const much = walked[cell]!;
    if (much === 0) return 0;
    const grown = 1 - Math.exp(-Math.max(age - last[cell]!, 0) / DAY_MS / OVERGROWS);
    return 1 - Math.exp(-much * (1 - grown * (0.22 + 0.5 * Math.exp(-much))));
  };

  return {
    columns,
    rows,
    cells,
    follow(trails, age) {
      if (trails === drawn && Math.abs(age - time) < DAY_MS / 4) return false;
      const before = drawn.at(-1);
      const now = trails[drawn.length - 1];
      // While somebody walks, only the last trail gets longer.
      const goesOn = drawn.length > 0 && trails.length === drawn.length && trails.slice(0, -1).every((trail, i) => trail === drawn[i]) && before!.at === now!.at && before!.places.every((value, i) => value === now!.places[i]);
      const isNext = trails.length === drawn.length + 1 && drawn.every((trail, i) => trail === trails[i]);
      if (goesOn) strides(now!.places.slice(before!.places.length - 2)).forEach((x, i, all) => void (i % 2 === 0 && i > 0 && tread(x, all[i + 1]!, now!.at)));
      else {
        if (!isNext) {
          walked.fill(0);
          last.fill(0);
        }
        for (const trail of isNext ? trails.slice(-1) : trails) strides(trail.places).forEach((x, i, all) => void (i % 2 === 0 && tread(x, all[i + 1]!, trail.at)));
      }
      drawn = trails;
      time = age;
      for (let cell = 0; cell < walked.length; cell++) cells[cell * 3] = shown(cell, age);
      const worn = (i: number, j: number) => cells[(Math.min(Math.max(j, 0), rows - 1) * columns + Math.min(Math.max(i, 0), columns - 1)) * 3]!;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < columns; i++) {
          const cell = (j * columns + i) * 3;
          cells[cell + 1] = worn(i + 1, j) - worn(i - 1, j);
          cells[cell + 2] = worn(i, j + 1) - worn(i, j - 1);
        }
      }
      return true;
    },
    at(x, z) {
      const [i, j] = [Math.floor(((x + half.x) / (half.x * 2)) * columns), Math.floor(((z + half.z) / (half.z * 2)) * rows)];
      return i < 0 || j < 0 || i >= columns || j >= rows ? 0 : cells[(j * columns + i) * 3]!;
    },
  };
}
