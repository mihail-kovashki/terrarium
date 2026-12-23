import { createRandom, deriveSeed } from "../random";
import { along, bend, between, cross, ease, GOLDEN, lathe, lerp, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import type { Species } from "../species";

export default {
  label: "Cabbage",
  group: "ground cover",
  foot: 0.1,
  sways: 0.03,
  rustle: { brushes: 5, spread: 0.24, frequency: 1200, fade: 0.05, level: 0.13 },
  grow: cabbage,
} satisfies Species;

const DEEP = linear("#40695f");
const LEAF = linear("#759b8e");
const BLOOM = linear("#a9c2b1");
const VEIN = linear("#cdd9bd");
const HEART = linear("#a9c48a");
const PALE = linear("#c9d9a6");

/** Leaves that close into the head. The ones before them stay open around it. */
const HEAD_LEAVES = 8;
const ROWS = 13;
const COLUMNS = 9;

function cabbage(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const open = 11 + Math.floor(whole() * 4);
  const leaves = open + HEAD_LEAVES;
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.88, 1.08);
  const crinkle = between(whole, 0.8, 1.25);
  const tint = between(whole, -0.18, 0.18);
  const grown = lerp(0.5, 1, growth);
  const radius = 0.108 * size * between(whole, 0.92, 1.08) * grown;
  const closing = ease(0.28, 0.9, growth);

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const born = (i / leaves) * 0.95 - 0.5;
    const age = ease(born, born + 0.6, growth);
    if (age <= 0) continue;
    /** From 0 on the outermost leaf to 1 on the innermost open one, and the same again through the head. */
    const inner = Math.min(i / (open - 1), 1);
    const inHead = Math.max((i - open) / (HEAD_LEAVES - 1), 0);
    const closed = i >= open ? closing : closing * 0.3 * inner ** 2;
    const heading = turn + i * GOLDEN + between(random, -0.2, 0.2);
    const ball = radius * lerp(1.06, 0.92, inHead);
    const length = lerp(size * lerp(0.32, 0.27, inner) * between(random, 0.92, 1.08) * lerp(0.6, 1, growth), ball * 3.7, i >= open ? closed : 0) * lerp(0.2, 1, age);
    const half = lerp(length * between(random, 0.46, 0.55), ball * 1.4 * lerp(0.4, 1, age), i >= open ? closed : 0);

    // An open leaf rises and rolls back at its tip. One in the head goes round the ball and over its top.
    const rise = lerp(0.4, 1.05, inner) + between(random, -0.1, 0.1) + (1 - age) * 0.3;
    const rolls = lerp(1.05, 0.5, inner) * between(random, 0.7, 1.2) * age;
    const start: Vec3 = [Math.cos(heading) * 0.016, -0.012 + inner * 0.012, Math.sin(heading) * 0.016];
    const path = bend(start, 14, length, () => heading, (t) => lerp(rise - rolls * t * t, 0.05 + 3.7 * t, closed));
    const across: Vec3 = [-Math.sin(heading), 0, Math.cos(heading)];
    const on = (s: number) => {
      const at = Math.min(s, 0.9999) * 14;
      const [from, to] = [path[Math.floor(at)]!, path[Math.floor(at) + 1]!];
      return { at: along(from, subtract(to, from), at % 1), forward: unit(subtract(to, from)) };
    };
    const cup = lerp(lerp(0.35, 0.8, inner), 1.4, closed);
    const wave = random() * Math.PI * 2;
    const frill = half * 0.12 * crinkle * lerp(1, 0.25, closed) * age;

    const rows = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLUMNS }, (_unused, c): Vec3 => {
        const u = side(c);
        const { s, width } = outline(r, Math.abs(u));
        const { at, forward } = on(s);
        const face = cross(across, forward);
        const wide = half * width;
        const bent = u * cup;
        const ruffle = frill * u * u * ease(0.15, 0.5, s) * (0.6 + Math.sin(r * 1.25 + wave + (u > 0 ? 1.7 : 0)));
        // Between the veins it bulges.
        const quilt = half * 0.035 * crinkle * (r % 2 ? 1 : -1) * Math.sin(Math.PI * Math.min(1, Math.abs(u) * 1.1)) * age;
        return along(along(at, across, (wide * Math.sin(bent)) / cup), face, (wide * (1 - Math.cos(bent))) / cup + ruffle + quilt);
      }),
    );
    const shade = tint + between(random, -0.15, 0.15);
    const heart = i >= open ? lerp(0.35, 0.9, inHead) : inner * 0.25;
    shape.leaf(start, () =>
      // The front of a leaf in the head is its outside, which is all that shows once it has closed.
      sheet(shape, i >= open ? rows.map((row) => [...row].reverse()) : rows, {
        soften: [0, i >= open ? 0.6 * closed : 0.5 * Math.cos(rise), 0],
        glow: 0.14,
        color: (r, c) => {
          const u = Math.abs(side(c));
          const t = r / (ROWS - 1);
          const green = mix(mix(DEEP, LEAF, 0.15 + t * 0.75 + shade + inner * 0.2), BLOOM, ease(0.6, 1, u) * 0.45 + t * 0.15);
          const fresh = mix(green, mix(HEART, PALE, t * 0.7), heart);
          const midrib = u === 0 ? 0.95 * (1 - t * 0.5) : u < 0.2 ? 0.6 * (1 - t) ** 2 : 0;
          return mix(fresh, VEIN, Math.max(midrib, r % 2 ? 0 : 0.5 * (1 - u * u) + 0.05));
        },
      }),
    );
  }

  // What the head is filled with, seen only through gaps between its leaves.
  const core = radius * 0.8 * ease(0.35, 0.8, growth);
  if (core > 0) {
    shape.leaf([0, 0, 0], () =>
      lathe(shape, [0, 0, 0], [[0.3, 0.1], [0.9, 0.6], [1, 1.1], [0.8, 1.95], [0, 2.4]].map(([r, h]) => [r! * core, h! * core] as const), {
        sides: 8,
        color: (t) => mix(DEEP, HEART, t),
      }),
    );
  }
  return shape.build();
}

/** How far across a column is, from -1 to 1. They are closer together at the midrib, to keep it narrow. */
const side = (column: number) => {
  const u = (column / (COLUMNS - 1)) * 2 - 1;
  return Math.sign(u) * Math.abs(u) ** 1.25;
};

/** A round leaf on a short stalk: how far along each row is, and half its width. The last row is the arc over the top. */
const outline = (row: number, u: number) => {
  if (row === 0) return { s: 0, width: 0.15 };
  const t = (row - 1) / (ROWS - 2);
  const angle = lerp(-1.42, 0.85, t);
  // Rows slant forwards from the midrib, as the side veins do.
  const slant = 0.5 * u * t * (1 - t);
  return { s: 0.58 + 0.42 * (Math.sin(angle) + (1 - Math.sin(0.85)) * t * t * (1 - u * u) + slant), width: Math.cos(angle) };
};
