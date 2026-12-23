import type { Shape } from "./shape";

/** A shape that a plant is kept to. It grows until it fills it, and no further. */
export interface Cut {
  form: CutForm;
  /** How large the shape is, as a part of the grown plant. */
  size: number;
}

export const CUT_FORMS = ["ball", "dome", "cone", "flat"] as const;
export type CutForm = (typeof CUT_FORMS)[number];
export const CUT_SIZE = { smallest: 0.3, largest: 1 } as const;

/** How far a plant reaches: from the ground, or from the bottom of its crown when it is a tree. */
export interface Bounds {
  low: number;
  high: number;
  wide: number;
}

/** A plant this high, with its leaves starting this far up, has a trunk. Only its crown is cut. */
const TREE = { high: 0.4, trunk: 0.22 };

export function boundsOf(shape: Shape): Bounds {
  const { positions } = shape;
  let [high, wide] = [0.01, 0.01];
  for (let i = 0; i < positions.length; i += 3) {
    high = Math.max(high, positions[i + 1]!);
    wide = Math.max(wide, Math.hypot(positions[i]!, positions[i + 2]!));
  }
  const small = Math.max(high, wide) * SMALL;
  const leaves = partsOf(shape).boxes.filter(({ size }) => size < small);
  const heights = leaves.map(({ middle }) => middle[1]).sort((a, b) => a - b);
  const low = heights[Math.floor(heights.length * 0.03)] ?? 0;
  return { low: high > TREE.high && low > high * TREE.trunk ? low : 0, high, wide };
}

type Point = readonly [x: number, y: number, z: number];

/** Brings a point back to the surface of the shape. Points inside stay, and so does the trunk. */
function trimmer({ form, size }: Cut, { low, high, wide }: Bounds): (point: Point) => Point {
  const tall = (high - low) * size;
  const broad = wide * size;
  const narrow = ([x, y, z]: Point, most: number): Point => {
    const away = Math.hypot(x, z);
    return away <= most ? [x, y, z] : [(x / away) * most, y, (z / away) * most];
  };
  const above = (trim: (point: Point) => Point) => (point: Point) => (low > 0 && point[1] <= low ? point : trim(point));
  switch (form) {
    case "flat":
      return above(([x, y, z]) => narrow([x, Math.min(y, low + tall), z], broad));
    case "cone":
      return above(([x, y, z]) => {
        const top = Math.min(y, low + tall);
        return narrow([x, top, z], broad * (1.02 - Math.max(top - low, 0) / tall));
      });
    case "dome":
    case "ball": {
      // A ball is as high as a dome, but its middle is halfway up.
      const middle = form === "ball" ? low + tall / 2 : low;
      const half = form === "ball" ? tall / 2 : tall;
      const across = form === "ball" ? broad * 0.9 : broad;
      return above(([x, y, z]) => {
        const out = Math.hypot(x / across, (y - middle) / half, z / across);
        return out <= 1 ? [x, y, z] : [x / out, middle + (y - middle) / out, z / out];
      });
    }
  }
}

/** Parts smaller than this share of the plant are leaves, or something like them. */
const SMALL = 0.45;

/**
 * Cuts a plant to a shape. What reaches out of the shape ends at its surface.
 * Leaves outside it are gone from a low plant, while the crown of a tree is
 * made denser with them, as it would be after years of clipping. The plant
 * keeps as many points as it had, so that its memory on the graphics card can
 * be used again.
 */
export function cutPlant(shape: Shape, cut: Cut, grown: Bounds): Shape {
  const trim = trimmer(cut, grown);
  const { positions } = shape;
  const { of, boxes } = partsOf(shape);
  const small = Math.max(grown.wide, grown.high) * SMALL;
  const inner = grown.low + (grown.high - grown.low) * cut.size * 0.5;
  /** Where leaves go that are outside, and how large they stay. */
  const moved = boxes.map(({ size, middle }, part) => {
    if (size > small) return undefined;
    // Leaves that hang below the crown are taken up into it.
    const inside = trim([middle[0], Math.max(middle[1], grown.low + 1e-4), middle[2]]);
    const off = Math.hypot(inside[0] - middle[0], inside[1] - middle[1], inside[2] - middle[2]);
    if (off <= size * 0.15) return undefined;
    if (grown.low === 0) return { to: inside, keep: 0 };
    // Not all in one skin, or it would look like a balloon.
    const deep = 1 - 0.3 * (((part * 2654435761) >>> 0) / 2 ** 32) ** 2;
    return { to: [inside[0] * deep, inner + (inside[1] - inner) * deep, inside[2] * deep] as const, keep: 0.85 };
  });
  const after = new Float32Array(positions.length);
  for (let v = 0; v < of.length; v++) {
    const point = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!] as const;
    const leaf = moved[of[v]!];
    const { middle, size } = boxes[of[v]!]!;
    if (leaf) after.set(point.map((value, axis) => leaf.to[axis]! + (value - middle[axis]!) * leaf.keep), v * 3);
    // A leaf that is still inside keeps its own shape.
    else after.set(grown.low > 0 && size < small * 0.4 ? point : trim(point), v * 3);
  }
  return { ...shape, positions: after };
}

interface Parts {
  /** Which part each point belongs to. */
  of: Uint32Array;
  boxes: { size: number; middle: Point }[];
}

const shapes = new WeakMap<Float32Array, Parts>();

/** The separate parts of a plant. A leaf or a stem is one part. */
function partsOf(shape: Shape): Parts {
  const found = shapes.get(shape.positions);
  if (found) return found;
  const { positions } = shape;
  const { of, count } = joined(shape);
  const least = new Float32Array(count * 3).fill(Infinity);
  const most = new Float32Array(count * 3).fill(-Infinity);
  for (let v = 0; v < of.length; v++) {
    for (let axis = 0; axis < 3; axis++) {
      const at = of[v]! * 3 + axis;
      least[at] = Math.min(least[at]!, positions[v * 3 + axis]!);
      most[at] = Math.max(most[at]!, positions[v * 3 + axis]!);
    }
  }
  const boxes = Array.from({ length: count }, (_, part) => {
    const from = (axis: number) => least[part * 3 + axis]!;
    const to = (axis: number) => most[part * 3 + axis]!;
    return {
      size: Math.hypot(to(0) - from(0), to(1) - from(1), to(2) - from(2)),
      middle: [(to(0) + from(0)) / 2, (to(1) + from(1)) / 2, (to(2) + from(2)) / 2] as const,
    };
  });
  const parts = { of, boxes };
  shapes.set(positions, parts);
  return parts;
}

const known = new WeakMap<Uint32Array, { of: Uint32Array; count: number }>();

/** Which points hang together. */
function joined({ positions, indices }: Shape): { of: Uint32Array; count: number } {
  const found = known.get(indices);
  if (found) return found;
  const parent = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  const root = (i: number) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = root(indices[i]!);
    parent[root(indices[i + 1]!)] = a;
    parent[root(indices[i + 2]!)] = a;
  }
  const names = new Map<number, number>();
  const of = parent.map((_, i) => {
    const top = root(i);
    if (!names.has(top)) names.set(top, names.size);
    return names.get(top)!;
  });
  const parts = { of, count: names.size };
  known.set(indices, parts);
  return parts;
}
