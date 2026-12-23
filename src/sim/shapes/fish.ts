import { clamp, ease, lathe, lerp } from "./kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** Fish for a river with plants, and for a reef. */
export type FishKind = "neon" | "clown";

interface Look {
  length: number;
  /** Half its height and half its width at the thickest, as shares of the length. */
  high: number;
  wide: number;
  /** `t` runs from the root of the tail to the nose, and `up` from the belly to the back, -1 to 1. */
  color(t: number, up: number): Vec3;
  glow?(t: number, up: number): number;
  fin: Vec3;
  /** The edge of its fins. */
  edge: Vec3;
  forked: number;
}

const [OLIVE, SILVER, BLUE, RED, CLEAR] = ["#5d6a4c", "#d9dfda", "#35c3e8", "#d8392f", "#cfd6c8"].map(linear) as [Vec3, Vec3, Vec3, Vec3, Vec3];
const [ORANGE, PALE, WHITE, BLACK] = ["#e8762a", "#f3a14c", "#f4f1e8", "#2b211d"].map(linear) as [Vec3, Vec3, Vec3, Vec3];

/** 1 on a stripe around `middle`, and 0 away from it. */
const stripe = (value: number, middle: number, width: number) => 1 - ease(width * 0.75, width, Math.abs(value - middle));

const LOOKS: Record<FishKind, Look> = {
  neon: {
    length: 0.21,
    high: 0.125,
    wide: 0.065,
    color(t, up) {
      const body = mix(SILVER, OLIVE, ease(0.25, 0.6, up));
      const red = mix(body, RED, ease(0.12, -0.05, up) * ease(0.62, 0.45, t));
      return mix(red, BLUE, stripe(up, 0.24, 0.24) * ease(0.08, 0.2, t));
    },
    glow: (t, up) => 0.34 * stripe(up, 0.24, 0.24) * ease(0.08, 0.2, t),
    fin: CLEAR,
    edge: SILVER,
    forked: 0.5,
  },
  clown: {
    length: 0.24,
    high: 0.19,
    wide: 0.085,
    color(t, up) {
      const body = mix(PALE, ORANGE, ease(-0.7, 0.2, up));
      // The middle band bulges towards the head.
      const bands = [[0.08, 0.05], [0.46 + 0.05 * (1 - up * up), 0.09], [0.78, 0.065]] as const;
      const white = Math.max(...bands.map(([middle, width]) => stripe(t, middle, width)));
      return mix(body, WHITE, white);
    },
    fin: ORANGE,
    edge: BLACK,
    forked: 0.1,
  },
};

export const fishLength = (kind: FishKind): number => LOOKS[kind].length;

/** A fish looking along x, with its middle at the origin. */
export function fish(kind: FishKind): Shape {
  const { length, high, wide, color, glow, fin, edge, forked } = LOOKS[kind];
  const shape = new ShapeBuilder();
  const RINGS = 26;
  const SIDES = 20;
  const from = -0.36 * length;
  const along = (t: number) => from + t * 0.84 * length;
  /** The outline of its side: a slim root of the tail, a full middle and a blunt nose. */
  const full = (t: number) => Math.sqrt(clamp(1 - t)) * (0.26 + 1.18 * ease(0, 0.75, t)) * 0.99 + 0.02;

  const vertices = Array.from({ length: RINGS + 1 }, (_, i) => {
    // Closer together at the nose, which is round.
    const t = 1 - (1 - i / RINGS) ** 1.5;
    const slope = (full(Math.min(t + 0.02, 1)) - full(t - 0.02)) / 0.04;
    return Array.from({ length: SIDES + 1 }, (_, k) => {
      const angle = (-k / SIDES) * Math.PI * 2;
      const [up, side] = [Math.sin(angle), Math.cos(angle)];
      const size = full(t);
      return shape.vertex(
        [along(t), up * size * high * length, side * size * wide * length],
        [-slope * high, up / high, side / wide].map((n, axis) => (axis === 0 ? n : n * high * wide * 14)) as unknown as Vec3,
        color(t, up),
        glow?.(t, up) ?? 0,
      );
    });
  }).flat();
  shape.grid(vertices, SIDES + 1);

  /** A thin fin between a line on the body and its outer edge. */
  const flat = (rows: readonly (readonly [root: readonly [number, number], tip: readonly [number, number]])[], z = 0, out = 0) => {
    const points = rows.flatMap(([root, tip]) =>
      [0, 0.5, 1].map((s) => {
        const at: Vec3 = [lerp(root[0], tip[0], s) * length, lerp(root[1], tip[1], s) * length, z + out * s];
        return shape.vertex(at, [0, 0, 1], mix(fin, edge, ease(0.55, 1, s) * 0.8));
      }),
    );
    shape.grid(points, 3);
  };
  // Tail, back and belly.
  flat(
    Array.from({ length: 7 }, (_, i) => {
      const v = 1 - (i / 6) * 2;
      return [[-0.35, v * high * 0.28], [-0.52 - 0.07 * Math.abs(v) ** (forked > 0.3 ? 1 : 3) * (forked > 0.3 ? 1 : -0.6), v * high * 1.02]] as const;
    }),
  );
  const top = (t: number) => full(t) * high * 0.96;
  const x = (t: number) => along(t) / length;
  flat([0.66, 0.56, 0.45, 0.34].map((t, i) => [[x(t), top(t)], [x(t) - 0.05, top(t) + high * [0.2, 0.7, 0.62, 0.35][i]!]] as const));
  flat([0.14, 0.26, 0.38, 0.46].map((t, i) => [[x(t), -top(t)], [x(t) - 0.05, -top(t) - high * [0.25, 0.45, 0.55, 0.15][i]!]] as const));
  for (const side of [1, -1]) {
    const z = side * wide * length * 0.93;
    flat([[[0.17, -0.01], [0.09, -0.005]], [[0.165, -0.03], [0.07, -0.045]], [[0.15, -0.045], [0.1, -0.075]]], z, side * length * 0.05);
    // An eye with a pale ring.
    const eye: Vec3 = [along(0.86), high * length * 0.12, side * full(0.86) * wide * length * 0.82];
    const size = length * 0.026;
    lathe(shape, eye, [[0, -size], [size * 0.8, -size * 0.6], [size, 0], [size * 0.8, size * 0.6], [0, size]], { color: () => BLACK, sides: 8 });
  }
  return shape.build();
}
