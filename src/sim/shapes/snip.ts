import { DAY_MS } from "../growth";
import type { Shape } from "./shape";

/** One cut with the scissors. Whatever hangs on this place is gone until it has grown back. */
export interface Snip {
  /** Where, and how wide around it, in parts of how large the plant is. So it moves out with a plant that still grows. */
  at: readonly [x: number, y: number, z: number];
  wide: number;
  /** How old the plant was, in milliseconds. */
  age: number;
}

/** What is shorter than this is a leaf, and falls whole. In parts of the plant. */
const LEAF = 0.12;
/** So many are kept for each plant, and then the oldest are taken as grown back. */
export const MOST_SNIPS = 40;
/** How much grows back in a day, in parts of how large the plant is. */
const REGROWS = 0.05;
/** Nothing in a plant is further from its foot than this. */
const LONGEST = 2.5;

/** Points are looked for this far apart along what is long, and what is this close to something hangs on it. In parts of the plant. */
const APART = 0.035;
const CLOSE = 0.05;
/** Going over to another part counts as this much further, so that a leaf hangs on its twig and not on the leaf beside it. */
const OVER = 0.15;
/** Two parts that are no further apart than this touch. Whatever touches something hangs on that, and only the rest on what is nearest. */
const TOUCHES = 0.01;
const AIR = 1000;
/** The least and the most that the blades take. */
export const BITE = { least: 0.03, most: 0.09 } as const;
/** One snip never takes more than this part of a plant. */
const MOST_FALLS = 0.6;
/** Pointing at a leaf takes no more than so many leaves and stems. For a whole limb one points at the limb. */
const WITH_LEAF = 80;
/** Snips are kept to a thousandth of the plant. */
const EXACT = 1000;

/** What hangs on what in a plant. The first points are those of the shape, and the others lie between them along its edges. */
export interface Hanging {
  size: number;
  points: Float32Array;
  /** For each point that is not a corner, the two corners it lies between and how far from the first. */
  between: readonly number[];
  /** How many corners and triangles the shape has. With as many, it is the same plant at another age. */
  corners: number;
  triangles: number;
  /** Which separate part each point belongs to. */
  part: Uint32Array;
  /** The next point on the way to the ground, or -1 at the end of the way. */
  to: Int32Array;
  /** How long that way is, in parts of the plant. */
  way: Float32Array;
  /** The points right beside point `i`, from `starts[i]` up to `starts[i + 1]`. */
  beside: Uint32Array;
  starts: Uint32Array;
  /** All parts, each after the one it hangs on. */
  parts: readonly Part[];
}

/** One leaf, stem or cap. */
interface Part {
  /** Its points, from where it begins outwards. */
  points: Uint32Array;
  /** The point of another part that it hangs on, or -1 when it stands by itself. */
  on: number;
  /** The next point along the edge that it touches, when it hangs between the two. Otherwise the same one. */
  towards: number;
}

const known = new WeakMap<Float32Array, Hanging>();

/**
 * Works out the shortest way from each point to the ground, along the plant and
 * not through the air. That takes a while, so it is taken over from `like`, the
 * same plant a little younger, as long as no leaf has come since.
 */
export function hangingOf(shape: Shape, like?: Hanging): Hanging {
  const found = known.get(shape.positions);
  if (found) return found;
  const { positions, indices } = shape;
  const corners = positions.length / 3;
  let size = 0.01;
  for (let i = 0; i < positions.length; i += 3) size = Math.max(size, positions[i + 1]!, Math.hypot(positions[i]!, positions[i + 2]!));
  if (like && like.corners === corners && like.triangles === indices.length) {
    const points = new Float32Array(like.points.length);
    for (let i = 0; i < positions.length; i++) points[i] = positions[i]! / size;
    for (let i = 0; i < like.between.length; i += 3) {
      const [low, high, t] = [like.between[i]! * 3, like.between[i + 1]! * 3, like.between[i + 2]!];
      for (let axis = 0; axis < 3; axis++) points[positions.length + i + axis] = points[low + axis]! * (1 - t) + points[high + axis]! * t;
    }
    const grown = { ...like, size, points };
    known.set(positions, grown);
    return grown;
  }

  const places = Array.from(positions, (value) => value / size);
  const edges: number[] = [];
  const between: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [indices[i + k]!, indices[i + ((k + 1) % 3)]!];
      const [low, high] = a < b ? [a, b] : [b, a];
      const far = Math.hypot(places[low * 3]! - places[high * 3]!, places[low * 3 + 1]! - places[high * 3 + 1]!, places[low * 3 + 2]! - places[high * 3 + 2]!);
      if (far > APART) {
        // The triangle on the other side has the same edge.
        const name = low * corners + high;
        if (seen.has(name)) continue;
        seen.add(name);
      }
      let before = low;
      for (let step = 1, steps = Math.ceil(far / APART); step < steps; step++) {
        const t = step / steps;
        const next = places.length / 3;
        for (let axis = 0; axis < 3; axis++) places.push(places[low * 3 + axis]! * (1 - t) + places[high * 3 + axis]! * t);
        between.push(low, high, t);
        edges.push(before, next);
        before = next;
      }
      edges.push(before, high);
    }
  }
  const points = Float32Array.from(places);
  const count = points.length / 3;

  const part = Uint32Array.from({ length: count }, (_, i) => i);
  const root = (i: number) => {
    while (part[i] !== i) i = part[i] = part[part[i]!]!;
    return i;
  };
  const starts = new Uint32Array(count + 1);
  for (let i = 0; i < edges.length; i += 2) {
    part[root(edges[i]!)] = root(edges[i + 1]!);
    starts[edges[i]!]!++;
    starts[edges[i + 1]!]!++;
  }
  for (let i = 0; i < count; i++) part[i] = root(i);
  let sum = 0;
  for (let i = 0; i <= count; i++) {
    const own = starts[i]!;
    starts[i] = sum;
    sum += own;
  }
  const beside = new Uint32Array(edges.length);
  const filled = starts.slice();
  for (let i = 0; i < edges.length; i += 2) {
    beside[filled[edges[i]!]!++] = edges[i + 1]!;
    beside[filled[edges[i + 1]!]!++] = edges[i]!;
  }

  // A grid, to find what is near.
  const across = Math.ceil(2 / CLOSE) + 5;
  const cellOf = (value: number) => Math.min(Math.max(Math.floor(value / CLOSE) + (across >> 1), 1), across - 2);
  const cells = new Uint32Array(across ** 3 + 1);
  const cell = Uint32Array.from({ length: count }, (_, i) => (cellOf(points[i * 3]!) * across + cellOf(points[i * 3 + 1]!)) * across + cellOf(points[i * 3 + 2]!));
  for (const name of cell) cells[name]!++;
  for (let i = 1; i < cells.length; i++) cells[i]! += cells[i - 1]!;
  const inside = new Uint32Array(count);
  for (let i = 0; i < count; i++) inside[--cells[cell[i]!]!] = i;

  const way = new Float32Array(count).fill(Infinity);
  // Each part is entered in one place only, and what it holds up hangs on that. Behind the points, the queue has a place for each part.
  const cost = new Float32Array(count * 2).fill(Infinity);
  const to = new Int32Array(count).fill(-1);
  const done = new Uint8Array(count);
  const entered = new Uint8Array(count);
  const entry = new Int32Array(count).fill(-1);
  const holds = new Int32Array(count).fill(-1);
  const apart = new Float32Array(count);
  const leadsTo = new Int32Array(count).fill(-1);
  const order = new Uint32Array(count);
  const queue = createQueue(cost);
  /** How near something this far from a point comes to the edges that go out from there, squared. The points lie too far apart to say which twig a leaf touches. */
  let touched = -1;
  const besideEdge = (at: number, dx: number, dy: number, dz: number, far: number): number => {
    let least = far;
    touched = at;
    for (let i = starts[at]!; i < starts[at + 1]!; i++) {
      const next = beside[i]! * 3;
      const [ex, ey, ez] = [points[next]! - points[at * 3]!, points[next + 1]! - points[at * 3 + 1]!, points[next + 2]! - points[at * 3 + 2]!];
      const along = dx * ex + dy * ey + dz * ez;
      const long = ex * ex + ey * ey + ez * ez;
      if (along <= 0 || long === 0) continue;
      const t = Math.min(along / long, 1);
      const near = (dx - ex * t) ** 2 + (dy - ey * t) ** 2 + (dz - ez * t) ** 2;
      if (near < least) [least, touched] = [near, beside[i]!];
    }
    return least;
  };
  let settled = 0;
  /** From this point of a part, which hangs on another one or stands by itself. */
  const spread = (first?: number) => {
    if (first !== undefined) {
      entered[part[first]!] = 1;
      cost[first] = way[first] = 0;
      queue.push(first);
    }
    for (let at = queue.pop(); at >= 0; at = queue.pop()) {
      if (at >= count) {
        const name = at - count;
        if (entered[name]) continue;
        entered[name] = 1;
        const [corner, from] = [entry[name]!, holds[name]!];
        // The gap decides what it hangs on, and is no part of the way from there on.
        cost[corner] = cost[from]! + OVER;
        way[corner] = way[from]! + apart[name]!;
        to[corner] = from;
        queue.push(corner);
        continue;
      }
      if (done[at]) continue;
      done[at] = 1;
      order[settled++] = at;
      const [x, y, z, own] = [points[at * 3]!, points[at * 3 + 1]!, points[at * 3 + 2]!, part[at]!];
      for (let i = starts[at]!; i < starts[at + 1]!; i++) {
        const next = beside[i]!;
        if (done[next]) continue;
        const far = Math.hypot(points[next * 3]! - x, points[next * 3 + 1]! - y, points[next * 3 + 2]! - z);
        const total = Math.fround(cost[at]! + far);
        if (total >= cost[next]!) continue;
        cost[next] = total;
        way[next] = way[at]! + far;
        to[next] = at;
        queue.push(next);
      }
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          // Three cells in a row lie behind each other.
          const row = cell[at]! + (i * across + j) * across;
          for (let k = cells[row - 1]!; k < cells[row + 2]!; k++) {
            const other = inside[k]!;
            const name = part[other]!;
            if (name === own || entered[name]) continue;
            const [dx, dy, dz] = [points[other * 3]! - x, points[other * 3 + 1]! - y, points[other * 3 + 2]! - z];
            const far = dx * dx + dy * dy + dz * dz;
            if (far > CLOSE * CLOSE || cost[at]! + OVER >= cost[count + name]!) continue;
            const gap = Math.sqrt(besideEdge(at, dx, dy, dz, far));
            const total = Math.fround(cost[at]! + Math.max(gap - TOUCHES, 0) * AIR + OVER);
            if (total >= cost[count + name]!) continue;
            cost[count + name] = total;
            entry[name] = other;
            holds[name] = at;
            apart[name] = gap;
            leadsTo[name] = touched;
            queue.push(count + name);
          }
        }
      }
    }
  };
  // First what stands on the ground, and then what hangs on nothing at all, each from its lowest point.
  const lowest = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const least = lowest.get(part[i]!);
    if (least === undefined || points[i * 3 + 1]! < points[least * 3 + 1]!) lowest.set(part[i]!, i);
  }
  const feet = [...lowest.values()].sort((a, b) => points[a * 3 + 1]! - points[b * 3 + 1]!);
  for (const i of feet) {
    if (points[i * 3 + 1]! >= 0.02) break;
    entered[part[i]!] = 1;
    cost[i] = way[i] = 0;
    queue.push(i);
  }
  spread();
  for (const i of feet) if (!done[i]) spread(i);
  const members = new Map<number, number[]>();
  for (const i of order) {
    const some = members.get(part[i]!);
    if (some) some.push(i);
    else members.set(part[i]!, [i]);
  }
  const parts = [...members.values()].map((points): Part => ({ points: Uint32Array.from(points), on: to[points[0]!]!, towards: to[points[0]!]! < 0 ? -1 : leadsTo[part[points[0]!]!]! }));
  const hanging = { size, points, between, corners, triangles: indices.length, part, to, way, beside, starts, parts };
  known.set(positions, hanging);
  return hanging;
}

/** A queue that gives back the cheapest first. */
function createQueue(cost: Float32Array) {
  const heap: number[] = [];
  const costs: number[] = [];
  const swap = (a: number, b: number) => {
    [heap[a], heap[b]] = [heap[b]!, heap[a]!];
    [costs[a], costs[b]] = [costs[b]!, costs[a]!];
  };
  return {
    push(i: number) {
      let at = heap.push(i) - 1;
      costs.push(cost[i]!);
      while (at > 0 && costs[(at - 1) >> 1]! > costs[at]!) {
        swap(at, (at - 1) >> 1);
        at = (at - 1) >> 1;
      }
    },
    /** -1 when it is empty. */
    pop(): number {
      const first = heap[0];
      if (first === undefined) return -1;
      swap(0, heap.length - 1);
      heap.pop();
      costs.pop();
      for (let at = 0; ; ) {
        let least = at;
        for (const below of [at * 2 + 1, at * 2 + 2]) if (below < heap.length && costs[below]! < costs[least]!) least = below;
        if (least === at) return first;
        swap(at, least);
        at = least;
      }
    },
  };
}

const rounded = (value: number) => Math.round(value * EXACT) / EXACT;

const awayFrom = ({ points }: Hanging, i: number, { at }: Pick<Snip, "at">) => Math.hypot(points[i * 3]! - at[0], points[i * 3 + 1]! - at[1], points[i * 3 + 2]! - at[2]);

/** What of a part is held no longer when the blades close there. Undefined when they don't touch it. */
function severed(hanging: Hanging, { points }: Part, snip: Pick<Snip, "at" | "wide">): { loose: Set<number>; between: Set<number>; from: number } | undefined {
  const between = new Set<number>();
  let from = Infinity;
  for (const i of points) {
    if (awayFrom(hanging, i, snip) > snip.wide) continue;
    between.add(i);
    from = Math.min(from, hanging.way[i]!);
  }
  if (between.size === 0) return undefined;
  const loose = new Set(points);
  const next = between.has(points[0]!) ? [] : [points[0]!];
  for (const i of next) loose.delete(i);
  for (let at = next.pop(); at !== undefined; at = next.pop()) {
    for (let i = hanging.starts[at]!; i < hanging.starts[at + 1]!; i++) {
      const other = hanging.beside[i]!;
      if (between.has(other) || !loose.delete(other)) continue;
      next.push(other);
    }
  }
  return { loose, between, from };
}

/**
 * The cut that is meant by pointing at this corner of a plant. On a leaf that
 * is the twig right behind it, and on a blade of grass the blade itself. Where
 * that is too thick for scissors, or holds up too much, it is the leaf alone, and undefined where
 * nothing can be cut.
 */
export function snipAt(shape: Shape, corner: number, age: number): Snip | undefined {
  const hanging = hangingOf(shape);
  const { points, part, to, way, parts } = hanging;
  const cutAt = (at: number, most = Infinity): Snip | undefined => {
    const own = parts.find((one) => part[one.points[0]!] === part[at])!;
    const place = [rounded(points[at * 3]!), rounded(points[at * 3 + 1]!), rounded(points[at * 3 + 2]!)] as const;
    // All around the stem has to be between the blades, so they open until it is.
    for (let wide: number = BITE.least; wide <= BITE.most; wide *= 1.3) {
      const snip = { at: place, wide: rounded(wide), age: Math.round(age) };
      const cut = severed(hanging, own, snip);
      if (!cut) continue;
      const tip = way[own.points.at(-1)!]! - wide;
      // From something thick they would only take a bite.
      if (cut.loose.size === cut.between.size && cut.loose.size < own.points.length && ![...cut.between].some((i) => way[i]! >= tip)) continue;
      const end = missing(shape, [snip], age);
      let falls = 0;
      for (let i = 0; i < hanging.corners; i++) if (end && end[i]! >= 0) falls++;
      if (end && parts.filter(({ points }) => end[points[0]!]! >= 0).length > most) return undefined;
      // Nearly the whole plant is for the button that removes it.
      return falls > 0 && falls < hanging.corners * MOST_FALLS ? snip : undefined;
    }
    return undefined;
  };
  /** Whether anything hangs on the part that this point belongs to. */
  const holdsUp = (at: number) => parts.some(({ on }) => on >= 0 && part[on] === part[at]);
  let twig = corner;
  while (twig >= 0 && part[twig] === part[corner]) twig = to[twig]!;
  return (twig >= 0 && way[twig]! >= BITE.least ? cutAt(twig, WITH_LEAF) : undefined) ?? cutAt(corner, holdsUp(corner) ? Infinity : WITH_LEAF);
}

/** How often a plant that was cut is drawn anew while it grows back, in milliseconds of its age. */
export const SPROUTS_MS = DAY_MS / 4;

/** Whether something of what a snip took is still missing in a plant of this age. */
export const stillShort = ({ age }: Snip, now: number): boolean => ((now - age) / DAY_MS) * REGROWS < LONGEST;

/** For each corner of the plant, the point where it ends now, or -1 where nothing is missing. Undefined when all of it is there. */
export function missing(shape: Shape, snips: readonly Snip[], age: number, like?: Hanging): Int32Array | undefined {
  const cuts = snips.filter((snip) => stillShort(snip, age));
  if (cuts.length === 0) return undefined;
  const hanging = hangingOf(shape, like);
  const { way, starts, beside } = hanging;
  const end = new Int32Array(way.length).fill(-1);
  /** How far from the ground there is something again, beyond a cut. */
  const until = new Float32Array(way.length).fill(Infinity);
  let any = false;
  for (const part of hanging.parts) {
    const { points, on, towards } = part;
    if (on >= 0 && until[on]! < Infinity) for (const i of points) until[i] = until[on]!;
    for (const cut of cuts) {
      const { loose, from } = severed(hanging, part, cut) ?? {};
      if (!loose) continue;
      const isLeaf = way[points.at(-1)!]! - way[points[0]!]! < LEAF;
      const grown = (isLeaf ? way[points[0]!]! : from!) + (Math.max(age - cut.age, 0) / DAY_MS) * REGROWS;
      for (const i of isLeaf ? points : loose) until[i] = Math.min(until[i]!, grown);
    }
    // What hangs between two points goes with the first of them that does, or it would be left in the air.
    const falls = on >= 0 && end[towards]! >= 0;
    if (falls) for (const i of points) until[i] = Math.min(until[i]!, way[points[0]!]!);
    const gone = new Set([...points].filter((i) => way[i]! >= until[i]!));
    if (gone.size === 0) continue;
    any = true;
    if (gone.size === points.length) {
      // It is drawn into what it hung on, or into that one's own end.
      const place = on < 0 ? points[0]! : end[on]! >= 0 ? end[on]! : on;
      for (const i of points) end[i] = place;
      continue;
    }
    // What is left of it ends at its own edge.
    const edge = [...points].filter((i) => !gone.has(i));
    for (const at of edge) {
      for (let i = starts[at]!; i < starts[at + 1]!; i++) {
        const other = beside[i]!;
        if (!gone.delete(other)) continue;
        end[other] = end[at]! >= 0 ? end[at]! : at;
        edge.push(other);
      }
    }
    for (const i of gone) end[i] = edge[0]!;
  }
  return any ? end : undefined;
}

/**
 * Takes away what the scissors cut off. It keeps as many corners as it had,
 * all drawn together where the plant ends now, so that its memory on the
 * graphics card can be used again.
 */
export function snipPlant(shape: Shape, snips: readonly Snip[], age: number, like?: Hanging): Shape {
  const end = missing(shape, snips, age, like);
  if (!end) return shape;
  const { points, size } = hangingOf(shape);
  const positions = shape.positions.slice();
  for (let i = 0; i < positions.length / 3; i++) {
    const at = end[i]!;
    if (at >= 0) for (let axis = 0; axis < 3; axis++) positions[i * 3 + axis] = points[at * 3 + axis]! * size;
  }
  return { ...shape, positions };
}

/** With one more. Those that have grown back are forgotten. */
export const withSnip = (snips: readonly Snip[], snip: Snip): Snip[] =>
  [...snips.filter((one) => stillShort(one, snip.age)), snip].slice(-MOST_SNIPS);

/** Whether nothing was cut between the two. Their ages may differ by this much, in milliseconds. */
export const sameSnips = (a: readonly Snip[], b: readonly Snip[], slack = 0): boolean =>
  a === b || (a.length === b.length && Math.abs((a.at(-1)?.age ?? 0) - (b.at(-1)?.age ?? 0)) <= slack);
