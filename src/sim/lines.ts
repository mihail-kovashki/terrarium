import { FLOOR, type Vessel } from "./vessel";

/**
 * A line drawn down the inside of the glass with a thin stick, which drags the
 * layers it passes along with it. Three numbers for each of its points: how far
 * around the glass it is, as a part of the whole way, how high it is, and how
 * high the ground was there at that moment. What is poured later was not there
 * to be dragged, so the last one is kept.
 */
export type Line = readonly number[];

export interface LinePoint {
  along: number;
  y: number;
  top: number;
}

/** Lines are kept this exactly, so that saves are short. */
export const LINE_PRECISION = 1e4;
/** Points closer together than this say nothing new. */
export const LINE_STEP = 0.02;
/** How wide the stick is, to either side. */
export const STICK = 0.042;
/** How far behind its tip things still follow it. */
const TAIL = 0.15;
/** The size of a cell of the field. */
const FINE = 0.0125;
const HIGHEST = 1.1;
/** Layers mix this far over their edge, and what is poured later must not mix into an old line. */
const BLUR = 0.02;

const round = (value: number) => Math.round(value * LINE_PRECISION) / LINE_PRECISION;

export const withPoint = (line: Line, { along, y, top }: LinePoint): Line => [...line, round(along), round(y), round(top)];

/** The short way around the glass from one place to another, below zero for the other way. */
export const wayBetween = (from: number, to: number) => ((((to - from + 0.5) % 1) + 1) % 1) - 0.5;

export interface Dragged {
  columns: number;
  rows: number;
  /** How far up from the floor it reaches. */
  height: number;
  /** For each cell, how far around the glass and how far up what is there now came from, in units. */
  offsets: Float32Array;
  /** Brings the field up to these lines. Quick when they only grew. */
  follow(lines: readonly Line[]): boolean;
}

/** Works out where everything at the glass was before the stick came by. `way` is how far it is around the glass. */
export function createDragged({ rim }: Vessel, way: number): Dragged {
  const columns = Math.round(way / FINE);
  const height = Math.min(HIGHEST, rim) - FLOOR;
  const rows = Math.round(height / FINE);
  const [wide, high] = [way / columns, height / rows];
  const offsets = new Float32Array(columns * rows * 2);
  let drawn: readonly Line[] = [];

  /** What is found at a place, between the cells. */
  const at = (field: Float32Array, column: number, row: number, part: 0 | 1): number => {
    const r = Math.min(Math.max(row, 0), rows - 1.001);
    const [c0, r0] = [Math.floor(column), Math.floor(r)];
    const [u, v] = [column - c0, r - r0];
    const cell = (c: number, k: number) => field[(k * columns + (((c % columns) + columns) % columns)) * 2 + part]!;
    return (cell(c0, r0) * (1 - u) + cell(c0 + 1, r0) * u) * (1 - v) + (cell(c0, r0 + 1) * (1 - u) + cell(c0 + 1, r0 + 1) * u) * v;
  };

  /** Moves the tip by a small step, and everything around it and just behind it along. */
  const drag = (from: LinePoint, dx: number, dy: number, gone: number) => {
    const length = Math.hypot(dx, dy);
    const [ux, uy] = [dx / length, dy / length];
    const tail = Math.min(TAIL, gone);
    const reach = STICK + tail;
    const middle = (from.along * way) / wide - 0.5;
    const line = (from.y - FLOOR) / high - 0.5;
    const changed: number[] = [];
    for (let row = Math.max(Math.ceil(line - reach / high), 0); row <= Math.min(line + reach / high, rows - 1); row++) {
      const y = FLOOR + (row + 0.5) * high;
      // There was only air above the ground.
      if (y > from.top) break;
      for (let column = Math.ceil(middle - reach / wide); column <= middle + reach / wide; column++) {
        const [x, up] = [(column - middle) * wide, (row - line) * high];
        const behind = Math.min(Math.max(-(x * ux + up * uy), 0), tail);
        const aside = Math.hypot(x + ux * behind, up + uy * behind) / STICK;
        if (aside >= 1) continue;
        const pull = (1 - aside * aside) ** 2 * (1 - behind / TAIL);
        const [sx, sy] = [column - (dx * pull) / wide, row - (dy * pull) / high];
        const across = at(offsets, sx, sy, 0) - dx * pull;
        const source = Math.min(Math.max(y + at(offsets, sx, sy, 1) - dy * pull, FLOOR), Math.max(from.top - BLUR, y));
        changed.push((row * columns + (((column % columns) + columns) % columns)) * 2, across, source - y);
      }
    }
    for (let i = 0; i < changed.length; i += 3) {
      offsets[changed[i]!] = changed[i + 1]!;
      offsets[changed[i]! + 1] = changed[i + 2]!;
    }
  };

  /** Draws a line from its point number `start` on. */
  const draw = (line: Line, start: number) => {
    let gone = 0;
    for (let i = 3; i + 2 < line.length; i += 3) {
      const [along, y, top] = [line[i - 3]!, line[i - 2]!, line[i - 1]!];
      const dx = wayBetween(along, line[i]!) * way;
      const dy = line[i + 1]! - y;
      const length = Math.hypot(dx, dy);
      if (length === 0) continue;
      const steps = Math.ceil(length / (STICK / 2));
      for (let k = 0; i >= start && k < steps; k++) {
        const part = k / steps;
        drag({ along: along + (dx * part) / way, y: y + dy * part, top: top + (line[i + 2]! - top) * part }, dx / steps, dy / steps, gone + length * part);
      }
      gone += length;
    }
  };

  return {
    columns,
    rows,
    height,
    offsets,
    follow(lines) {
      if (lines === drawn) return false;
      const last = drawn.length - 1;
      const grown = (line: Line, i: number) => {
        const now = lines[i];
        return now === line || (i === last && now !== undefined && now.length >= line.length && line.every((value, k) => value === now[k]));
      };
      const kept = drawn.every(grown);
      if (!kept) offsets.fill(0);
      for (let i = kept ? Math.max(last, 0) : 0; i < lines.length; i++) draw(lines[i]!, kept && i === last ? Math.max(drawn[i]!.length, 3) : 3);
      drawn = lines;
      return true;
    },
  };
}
