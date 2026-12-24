import { clamp, climb } from "./math";
import { fromCore, pullIn, type Vessel } from "./vessel";

/** One pull of the rake: the places its middle went through, two numbers for each. Later ones lie over earlier ones. */
export type Furrow = readonly number[];

export interface Spot {
  x: number;
  z: number;
}

/** The tines are this far apart, and the outer ones this far from the middle. */
const APART = 0.05;
const TINES = 5;
export const RAKE = { apart: APART, tines: TINES, wide: ((TINES - 1) / 2) * APART } as const;
/** How far to the side it moves the sand. */
const SWEEPS = RAKE.wide + APART / 2;

/** Places are kept this exactly, so that saves are short. */
export const FURROW_PRECISION = 1e4;
/** Points closer together than this say nothing new. */
const STEP = 0.03;
/** The rake is drawn behind the hand at this distance, which rounds off its way. */
const BEHIND = 0.07;
/** The most steps for one movement of the hand. Enough to cross the widest vessel and go around what is in the way. */
const STEPS = 160;
/** More than this are never seen at once, because the later ones cover the earlier ones. */
const MOST = 120;

const round = (value: number) => Math.round(value * FURROW_PRECISION) / FURROW_PRECISION;

/** Where the rake may be: inside the glass, and beside the stones instead of on them. So it goes around a stone in rings. */
export function besideStones(vessel: Vessel, { x, z }: Spot, stones: readonly (Spot & { radius: number })[]): Spot {
  for (const stone of stones) {
    const least = stone.radius + SWEEPS;
    const away = Math.hypot(x - stone.x, z - stone.z);
    if (away >= least) continue;
    const [ox, oz] = away < 1e-6 ? [1, 0] : [(x - stone.x) / away, (z - stone.z) / away];
    [x, z] = [stone.x + ox * least, stone.z + oz * least];
  }
  [x, z] = pullIn(vessel, x, z, vessel.innerRadius - RAKE.wide);
  return { x, z };
}

/** A step around the stone that is in the way, or undefined once the rake is on the side of the hand. */
function alongStone(vessel: Vessel, at: Spot, hand: Spot, stones: readonly (Spot & { radius: number })[]): Spot | undefined {
  const stone = stones.find(({ x, z, radius }) => Math.hypot(at.x - x, at.z - z) < radius + SWEEPS + STEP * 0.5);
  if (!stone) return undefined;
  const from = Math.atan2(at.z - stone.z, at.x - stone.x);
  const to = Math.atan2(hand.z - stone.z, hand.x - stone.x);
  const way = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const least = stone.radius + SWEEPS;
  const step = STEP / least;
  if (Math.abs(way) < step) return undefined;
  const angle = from + Math.sign(way) * step;
  return besideStones(vessel, { x: stone.x + Math.cos(angle) * least, z: stone.z + Math.sin(angle) * least }, stones);
}

/** Draws the rake towards the hand. Gives back the longer furrow, or the same one when it did not get far enough. */
export function drawTo(vessel: Vessel, furrow: Furrow, hand: Spot, stones: readonly (Spot & { radius: number })[]): Furrow {
  let [x, z] = [furrow.at(-2)!, furrow.at(-1)!];
  const longer = [...furrow];
  // However quick the hand was, the rake went all the way in between.
  for (let i = 0; i < STEPS; i++) {
    const left = Math.hypot(hand.x - x, hand.z - z);
    if (left < BEHIND + STEP) break;
    let next = besideStones(vessel, { x: x + ((hand.x - x) / left) * STEP, z: z + ((hand.z - z) / left) * STEP }, stones);
    // Held up by a stone, it slides along it to the side where the hand is.
    if (Math.hypot(next.x - x, next.z - z) < STEP * 0.7) next = alongStone(vessel, { x, z }, hand, stones) ?? next;
    if (Math.hypot(next.x - x, next.z - z) < STEP * 0.3) break;
    // Wedged between things it would go to and fro without end, so every step has to bring it nearer.
    if (Math.hypot(hand.x - next.x, hand.z - next.z) >= left) break;
    [x, z] = [next.x, next.z];
    longer.push(round(x), round(z));
  }
  return longer.length > furrow.length ? longer : furrow;
}

export const beginFurrow = ({ x, z }: Spot): Furrow => [round(x), round(z)];

/** What is left of the furrows after the ground was worked on around a place. The same list when none came near. */
export function wipeFurrows(furrows: readonly Furrow[], { x, z, reach }: Spot & { reach: number }): readonly Furrow[] {
  let touched = false;
  const left: Furrow[] = [];
  for (const furrow of furrows) {
    const parts: number[][] = [[]];
    for (let i = 0; i < furrow.length; i += 2) {
      const [px, pz] = [furrow[i]!, furrow[i + 1]!];
      if (Math.hypot(px - x, pz - z) >= reach) parts.at(-1)!.push(px, pz);
      else if (parts.at(-1)!.length > 0) parts.push([]);
    }
    const kept = parts.filter(({ length }) => length >= 4);
    if (kept.length === 1 && kept[0]!.length === furrow.length) left.push(furrow);
    else {
      touched = true;
      left.push(...kept);
    }
  }
  return touched ? left : furrows;
}

/** The size of a cell of the field. */
const FINE = 0.01;

export interface Raked {
  columns: number;
  rows: number;
  /** Four numbers for each cell: how the sand leans in x and in z, how high it is from -1 to 1, and how much of it was raked. */
  cells: Float32Array;
  /** Brings the field up to these furrows. Returns whether anything changed. Quick when the last one only grew. */
  follow(furrows: readonly Furrow[]): boolean;
  /** The furrows that can still be seen. */
  seen(): readonly Furrow[];
}

const sameNumbers = (a: Furrow, b: Furrow, length = a.length) => {
  if (a === b) return true;
  if (b.length < length) return false;
  for (let i = 0; i < length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** Works out what the rake left behind, as a field over the whole ground. */
export function createRaked(vessel: Vessel): Raked {
  const { half } = vessel;
  const [columns, rows] = [Math.round((half.x * 2) / FINE), Math.round((half.z * 2) / FINE)];
  const [wide, deep] = [(half.x * 2) / columns, (half.z * 2) / rows];
  const cells = new Float32Array(columns * rows * 4);
  /** Which furrow is on top in each cell, counted from 1. */
  const owner = new Uint16Array(columns * rows);
  let drawn: readonly Furrow[] = [];

  /** Lays what the tines leave over a cell. `aside` is how far it is from the middle of the rake, and its side is where (ox, oz) points. */
  const lay = (cell: number, aside: number, ox: number, oz: number, by: number) => {
    // The outer edge is a low bank that runs out.
    const cover = 1 - climb((Math.abs(aside) - RAKE.wide) / (SWEEPS - RAKE.wide));
    if (cover <= 0) return;
    const wave = (aside / APART) * Math.PI * 2;
    const at = cell * 4;
    const lean = -Math.sin(wave);
    const mix = (part: number, value: number) => void (cells[at + part] = cells[at + part]! * (1 - cover) + value * cover);
    mix(0, lean * ox);
    mix(1, lean * oz);
    mix(2, -Math.cos(wave));
    cells[at + 3] = Math.max(cells[at + 3]!, cover);
    if (cover > 0.5) owner[cell] = by;
  };

  const each = (x0: number, z0: number, x1: number, z1: number, visit: (cell: number, x: number, z: number) => void) => {
    const column = (x: number) => (x + half.x) / wide - 0.5;
    const row = (z: number) => (z + half.z) / deep - 0.5;
    for (let r = Math.max(Math.ceil(row(Math.min(z0, z1) - SWEEPS)), 0); r <= Math.min(row(Math.max(z0, z1) + SWEEPS), rows - 1); r++) {
      for (let c = Math.max(Math.ceil(column(Math.min(x0, x1) - SWEEPS)), 0); c <= Math.min(column(Math.max(x0, x1) + SWEEPS), columns - 1); c++) {
        visit(r * columns + c, (c + 0.5) * wide - half.x, (r + 0.5) * deep - half.z);
      }
    }
  };

  /** Draws a furrow from its point number `start` on. */
  const draw = (furrow: Furrow, start: number, by: number) => {
    for (let i = Math.max(start, 2); i + 1 < furrow.length; i += 2) {
      const [x0, z0, x1, z1] = [furrow[i - 2]!, furrow[i - 1]!, furrow[i]!, furrow[i + 1]!];
      const length = Math.hypot(x1 - x0, z1 - z0);
      if (length < 1e-9) continue;
      const [ux, uz] = [(x1 - x0) / length, (z1 - z0) / length];
      // Which way it went before, to fill the wedge on the outside of a bend.
      const [px, pz] = i >= 4 ? [x0 - furrow[i - 4]!, z0 - furrow[i - 3]!] : [0, 0];
      const bends = px !== 0 || pz !== 0;
      each(x0, z0, x1, z1, (cell, x, z) => {
        const [dx, dz] = [x - x0, z - z0];
        const along = dx * ux + dz * uz;
        if (along >= 0 && along <= length) return lay(cell, dx * -uz + dz * ux, -uz, ux, by);
        if (along >= 0 || !bends || dx * px + dz * pz <= 0) return;
        const away = Math.hypot(dx, dz);
        if (away < 1e-9) return;
        const side = dx * -uz + dz * ux < 0 ? -1 : 1;
        lay(cell, away * side, (dx / away) * side, (dz / away) * side, by);
      });
    }
  };

  return {
    columns,
    rows,
    cells,
    follow(furrows) {
      if (furrows === drawn) return false;
      const last = drawn.length - 1;
      const kept = drawn.length <= furrows.length && drawn.every((furrow, i) => sameNumbers(furrow, furrows[i]!) && (i === last || furrow.length === furrows[i]!.length));
      if (kept && furrows.length === drawn.length && (last < 0 || furrows[last]!.length === drawn[last]!.length)) {
        drawn = furrows;
        return false;
      }
      if (!kept) {
        cells.fill(0);
        owner.fill(0);
      }
      for (let i = kept ? Math.max(last, 0) : 0; i < furrows.length; i++) draw(furrows[i]!, kept && i === last ? drawn[i]!.length : 0, i + 1);
      drawn = furrows;
      return true;
    },
    seen() {
      const there = new Uint8Array(drawn.length + 1);
      for (let cell = 0; cell < owner.length; cell++) {
        if (owner[cell] === 0) continue;
        const x = ((cell % columns) + 0.5) * wide - half.x;
        const z = (Math.floor(cell / columns) + 0.5) * deep - half.z;
        if (fromCore(vessel, x, z) <= vessel.innerRadius) there[owner[cell]!] = 1;
      }
      const left = drawn.filter((_, i) => there[i + 1] === 1);
      return (left.length === drawn.length ? drawn : left).slice(-MOST);
    },
  };
}

/** How far the rake leans into its way, for whoever draws it: the way it last went, as an angle. */
export function headingOf(furrow: Furrow): number | undefined {
  if (furrow.length < 4) return undefined;
  const from = clamp(furrow.length - 8, 0, furrow.length - 4);
  return Math.atan2(furrow.at(-2)! - furrow[from]!, furrow.at(-1)! - furrow[from + 1]!);
}
