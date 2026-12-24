import type { Measured } from "../../render/measure";

export type Point = readonly [x: number, y: number];

/** A line that somebody would draw, with how much it matters: 3 for an outline, 2 for an edge inside a thing, 1 for a fold. */
export interface Trace {
  points: Point[];
  weight: number;
}

/** A jump in depth larger than this, in units, is an edge. */
const JUMP = 0.03;
/** Surfaces that turn away from each other by more than this (as a cosine) have a fold between them. */
const FOLD = 0.72;
/** Shorter lines are dirt, in pixels. */
const SHORTEST = 13;

/** So much must the color change within a part, all three together, before somebody draws a line there: a face, a door, a stripe. */
const COLOR = 105;

/** Finds the lines in what was measured: around things, between leaves, along folds and, with a picture, where colors meet. */
export function traceLines({ width, height, part, thing, depth, facing }: Measured, colors?: Uint8ClampedArray): Trace[] {
  const apart = (a: number, b: number) =>
    !colors ? 0 : Math.abs(colors[a * 4]! - colors[b * 4]!) + Math.abs(colors[a * 4 + 1]! - colors[b * 4 + 1]!) + Math.abs(colors[a * 4 + 2]! - colors[b * 4 + 2]!);
  const marks = new Float32Array(width * height);
  const compare = (a: number, b: number) => {
    if (part[a] === part[b] && part[a] === 0) return;
    const [da, db] = [depth[a]!, depth[b]!];
    // The line belongs to what is nearer.
    const near = da <= db ? a : b;
    let weight = 0;
    if (thing[a] !== thing[b]) weight = Math.abs(da - db) > JUMP || part[a] === 0 || part[b] === 0 ? 3 : 2;
    else if (Math.abs(da - db) > JUMP) weight = 2;
    else if (part[a] !== part[b]) weight = 1;
    else if (thing[a]! > 1 && facing[a * 3]! * facing[b * 3]! + facing[a * 3 + 1]! * facing[b * 3 + 1]! + facing[a * 3 + 2]! * facing[b * 3 + 2]! < FOLD) weight = 1;
    else if (thing[a]! > 1 && apart(a, b) > COLOR) weight = 1.4;
    if (weight > marks[near]!) marks[near] = weight;
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const at = y * width + x;
      compare(at, at + 1);
      compare(at, at + width);
    }
  }
  thin(marks, width, height);
  return link(marks, width);
}

/** Makes every line one pixel wide (Zhang and Suen, 1984). */
function thin(marks: Float32Array, width: number, height: number): void {
  const around = [-width, -width + 1, 1, width + 1, width, width - 1, -1, -width - 1];
  let marked: number[] = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) if (marks[y * width + x]) marked.push(y * width + x);
  for (let changed = true; changed; ) {
    changed = false;
    for (const odd of [false, true]) {
      const gone: number[] = [];
      marked = marked.filter((at) => {
        const p = around.map((step) => (marks[at + step] ? 1 : 0)) as number[];
        const near = p.reduce((sum, one) => sum + one, 0);
        if (near < 2 || near > 6) return true;
        let turns = 0;
        for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) turns++;
        if (turns !== 1) return true;
        const [n, e, s, w] = [p[0]!, p[2]!, p[4]!, p[6]!];
        if (odd ? n * e * w || n * s * w : n * e * s || e * s * w) return true;
        gone.push(at);
        return false;
      });
      for (const at of gone) marks[at] = 0;
      changed ||= gone.length > 0;
    }
  }
}

/** Follows the marks from end to end, going straight on where lines cross. */
function link(marks: Float32Array, width: number): Trace[] {
  const steps = [1, width + 1, width, width - 1, -1, -width - 1, -width, -width + 1];
  const used = new Uint8Array(marks.length);
  const traces: Trace[] = [];
  const follow = (from: number, first: number): { way: number[]; sum: number } => {
    const way: number[] = [];
    let [at, heading, sum] = [from, first, 0];
    for (;;) {
      let next = -1;
      for (const turn of [0, 1, -1, 2, -2]) {
        const to = at + steps[(heading + turn + 8) % 8]!;
        if (to < 0 || to >= marks.length || !marks[to] || used[to]) continue;
        [next, heading] = [to, (heading + turn + 8) % 8];
        break;
      }
      if (next < 0) return { way, sum };
      used[next] = 1;
      way.push(next);
      sum += marks[next]!;
      at = next;
    }
  };
  for (let from = width; from < marks.length - width; from++) {
    if (!marks[from] || used[from]) continue;
    used[from] = 1;
    const heading = steps.findIndex((step) => marks[from + step] && !used[from + step]);
    if (heading < 0) continue;
    const there = follow(from, heading);
    const back = follow(from, (heading + 4) % 8);
    const way = [...back.way.reverse(), from, ...there.way];
    if (way.length < SHORTEST) continue;
    traces.push({ points: way.map((at) => [at % width, Math.floor(at / width)]), weight: (there.sum + back.sum + marks[from]!) / way.length });
  }
  return traces;
}

/** Takes the steps of the pixels out of a line. `soft` is how far apart points may be that still pull on each other. */
export function smoothLine(points: readonly Point[], soft: number): Point[] {
  const last = points.length - 1;
  const closed = Math.hypot(points[0]![0] - points[last]![0], points[0]![1] - points[last]![1]) < 3 && last > 20;
  const step = Math.max(Math.floor(soft / 2), 1);
  const smooth: Point[] = [];
  for (let i = 0; i <= last; i += i === last ? 1 : Math.min(step, last - i)) {
    // Its ends stay where they are.
    const reach = closed ? soft : Math.min(soft, i, last - i);
    let [x, y, all] = [0, 0, 0];
    for (let k = -reach; k <= reach; k++) {
      const [px, py] = points[closed ? (i + k + last) % last : i + k]!;
      const pull = 1 + Math.cos((k / (reach + 1)) * Math.PI);
      x += px * pull;
      y += py * pull;
      all += pull;
    }
    smooth.push([x / all, y / all]);
  }
  return smooth;
}

/**
 * Leaves out what stands too close to a line that is drawn already. Nobody
 * draws every leaflet: the long outlines come first, and the rest fills the gaps.
 */
export function chooseLines(traces: readonly Trace[], width: number, height: number, apart: number): Trace[] {
  const cell = Math.max(apart, 1);
  const columns = Math.ceil(width / cell) + 1;
  const taken = new Uint8Array(columns * (Math.ceil(height / cell) + 1));
  const at = ([x, y]: Point) => Math.floor(y / cell) * columns + Math.floor(x / cell);
  const worth = ({ points, weight }: Trace) => Math.min(points.length, 160) * weight ** 1.6;
  return [...traces]
    .sort((a, b) => worth(b) - worth(a))
    .flatMap((trace) => {
      // Only the parts that are free are drawn, so a line may break off where it runs into another.
      const pieces: Point[][] = [[]];
      for (const point of trace.points) {
        if (taken[at(point)]) {
          if (pieces.at(-1)!.length > 0) pieces.push([]);
        } else pieces.at(-1)!.push(point);
      }
      const whole = pieces.filter(({ length }) => length > trace.points.length * 0.75).length > 0 ? [trace.points] : pieces.filter(({ length }) => length >= Math.max(SHORTEST, apart * 2));
      for (const points of whole) for (const point of points) taken[at(point)] = 1;
      return whole.map((points) => ({ points, weight: trace.weight }));
    });
}
