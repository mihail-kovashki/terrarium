import { createRandom, deriveSeed } from "../random";
import { bend, between, blade, ease, GOLDEN, lathe, lerp } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Water lily",
  group: "water",
  foot: 0.12,
  floats: true,
  rustle: { brushes: 2, spread: 0.08, frequency: 700, fade: 0.05, level: 0.12 },
  grow: waterLily,
} satisfies Species;

const PADS = 9;
/** Pads that are already open when it is planted. */
const PLANTED = 3;
const AROUND = 18;

const LEAF = linear("#5d7f45");
const DEEP = linear("#3f5f3a");
const VEIN = linear("#8fa765");
const BRONZE = linear("#7a5a42");
const BLUSH = linear("#d9a3ad");
const WHITE = linear("#f3ebe2");
const SEPAL = linear("#7d8a58");
const GOLD = linear("#dba83c");

function waterLily(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const turn = random() * Math.PI * 2;
  const spread = lerp(0.62, 1, growth);

  for (let i = 0; i < PADS; i++) {
    const own = createRandom(deriveSeed(seed, i + 1));
    const birth = i < PLANTED ? 0 : lerp(0.02, 0.7, (i - PLANTED + own()) / (PADS - PLANTED));
    const full = between(own, 0.085, 0.13) * (i < PLANTED ? 1 : 0.92);
    const size = full * (i < PLANTED ? lerp(0.55, 1, growth) : ease(birth, birth + 0.3, growth));
    const angle = turn + i * GOLDEN + between(own, -0.25, 0.25);
    const away = (0.1 + 0.085 * Math.sqrt(i) * 1.15) * spread;
    const middle: Vec3 = [Math.cos(angle) * away, 0.005 + i * 0.0016, Math.sin(angle) * away];
    const facing = angle + Math.PI + between(own, -0.7, 0.7);
    const young = 1 - ease(birth + 0.1, birth + 0.5, growth);
    const tint = own();
    if (size > 0.002) shape.leaf(middle, () => pad(shape, middle, size, facing, i < PLANTED ? 0.15 : young, tint));
  }

  const open = ease(0.4, 0.95, growth);
  if (open > 0) flower(shape, deriveSeed(seed, 50), open);
  return shape.build();
}

/** A round leaf with a slit towards its stalk, flat on the water, and a rim that turns up a little. */
function pad(shape: ShapeBuilder, [x, y, z]: Vec3, size: number, facing: number, young: number, tint: number): void {
  const slit = 0.2;
  const body = mix(mix(LEAF, DEEP, tint * 0.7), BRONZE, young * 0.6);
  const at = (part: number, i: number): number => {
    const angle = facing + slit + (i / AROUND) * (Math.PI * 2 - slit * 2);
    const wave = 1 + 0.03 * Math.sin(i * 1.9 + tint * 9);
    const r = size * part * wave;
    const rim = part === 1 ? size * 0.035 : 0;
    const vein = i % 3 === 0 ? 0.3 * (1 - part * 0.6) : 0;
    const color = mix(mix(body, VEIN, vein), BRONZE, part === 1 ? 0.35 : 0);
    return shape.vertex(
      [x + Math.cos(angle) * r, y + rim, z + Math.sin(angle) * r],
      [-Math.cos(angle) * 0.12 * part, 1, -Math.sin(angle) * 0.12 * part],
      color,
    );
  };
  const heart = shape.vertex([x, y, z], [0, 1, 0], mix(body, VEIN, 0.5));
  let inner = Array.from({ length: AROUND + 1 }, (_, i) => at(0.5, i));
  for (let i = 0; i < AROUND; i++) shape.triangle(heart, inner[i + 1]!, inner[i]!);
  for (const part of [0.93, 1]) {
    const outer = inner.map((_, i) => at(part, i));
    for (let i = 0; i < AROUND; i++) {
      shape.triangle(inner[i]!, inner[i + 1]!, outer[i]!);
      shape.triangle(inner[i + 1]!, outer[i + 1]!, outer[i]!);
    }
    inner = outer;
  }
}

/** One flower in the middle, which opens from a bud. */
function flower(shape: ShapeBuilder, seed: number, open: number): void {
  const random = createRandom(seed);
  const pink = random();
  const start: Vec3 = [0, 0.012, 0];
  const size = lerp(0.35, 1, open) * between(random, 0.9, 1.1);
  const rows = [
    { petals: 5, length: 0.105, width: 0.021, pitch: 0.2, sepal: true },
    { petals: 9, length: 0.105, width: 0.02, pitch: 0.42, sepal: false },
    { petals: 8, length: 0.092, width: 0.018, pitch: 0.8, sepal: false },
    { petals: 6, length: 0.074, width: 0.015, pitch: 1.12, sepal: false },
  ];
  for (const [row, { petals, length, width, pitch, sepal }] of rows.entries()) {
    for (let i = 0; i < petals; i++) {
      const heading = (i / petals) * Math.PI * 2 + row * 0.5 + between(random, -0.08, 0.08);
      // Closed petals stand up together.
      const up = lerp(1.45, pitch + between(random, -0.06, 0.06), open);
      const from: Vec3 = [Math.cos(heading) * 0.012, 0.012, Math.sin(heading) * 0.012];
      const path = bend(from, 5, length * size, () => heading, (t) => up + t * 0.35);
      const heart = sepal ? SEPAL : mix(WHITE, BLUSH, 0.35 + pink * 0.65);
      const tip = sepal ? mix(SEPAL, WHITE, 0.4) : mix(WHITE, BLUSH, pink * 0.35);
      shape.leaf(start, () =>
        blade(shape, path, {
          width: (t) => width * size * Math.sin(Math.PI * Math.min(0.16 + t * 0.84, 1)) ** 0.7,
          color: (t) => mix(heart, tip, t * 1.2),
          fold: 0.35,
          soften: [0, 0.8, 0],
          // Petals let light through, so their shaded side is never dark.
          glow: sepal ? 0.1 : 0.32,
        }),
      );
    }
  }
  const gold = 0.022 * size * open;
  shape.leaf(start, () =>
    lathe(shape, [0, 0.014, 0], [[gold * 0.7, 0], [gold, gold], [gold * 0.6, gold * 1.7], [0, gold * 1.8]], {
      color: (t) => mix(GOLD, WHITE, t * 0.2),
      sides: 9,
      shape: (angle) => 1 + 0.14 * Math.cos(angle * 9),
    }),
  );
}
