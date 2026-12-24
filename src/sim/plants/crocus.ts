import { createRandom, deriveSeed } from "../random";
import { around, petal } from "../shapes/corolla";
import { swell } from "../shapes/flower";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Crocuses",
  group: "flowers",
  foot: 0.09,
  rustle: { brushes: 4, spread: 0.18, frequency: 3300, fade: 0.03, level: 0.08 },
  grow: seeding(crocus, 0.09),
} satisfies Species;

const DEEP = linear("#38542f");
const LEAF = linear("#5f8449");
const STRIPE = linear("#dbe3c8");
const SHEATH = linear("#e4e3d2");
const SAFFRON = linear("#e0751f");

interface Colors {
  throat: Vec3;
  petal: Vec3;
  rim: Vec3;
  /** The fine lines that run up a petal, and how strong they are. */
  vein: Vec3;
  veins: number;
}

const COLORS: readonly Colors[] = [
  { throat: linear("#5d3a86"), petal: linear("#8a63b8"), rim: linear("#b296d6"), vein: linear("#5a3a8c"), veins: 0.45 },
  { throat: linear("#7d5fa0"), petal: linear("#ece8ec"), rim: linear("#f4f1ee"), vein: linear("#8f74b4"), veins: 0.3 },
  { throat: linear("#b9741f"), petal: linear("#e6a92e"), rim: linear("#f0c551"), vein: linear("#a86a26"), veins: 0.25 },
];

/** Goblets that stand straight on the ground between thin leaves. They come first, and are coloured from the start. */
function crocus(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.15, 0.15);
  const colors = COLORS[Math.floor(whole() * COLORS.length)]!;
  const flowers = Math.round(between(whole, 5.6, 9.4));
  const leaves = Math.round(between(whole, 26, 36));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const born = -0.6 + ((i * 0.618) % 1) * 0.6;
    const age = ease(born, born + 0.95, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.5) / leaves);
    const heading = turn + i * GOLDEN + between(random, -0.4, 0.4);
    const from: Vec3 = [Math.cos(heading) * out * 0.065, -0.012, Math.sin(heading) * out * 0.065];
    const length = between(random, 0.17, 0.28) * swell(age, 0.3);
    const pitch = lerp(1.45, 1.05, out) + between(random, -0.15, 0.15);
    addLeaf(shape, from, bend(from, 5, length, () => heading, (t) => pitch - 1.15 * out * t ** 1.5), clamp(0.5 + tint + between(random, -0.3, 0.3)), age);
  }

  for (let i = 0; i < flowers; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    // A few buds stand there on the first day, and the rest follow.
    const born = -0.5 + (i / flowers) * 0.75;
    const age = ease(born, born + 0.7, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.2) / flowers);
    const heading = turn + 0.7 + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(heading) * out * 0.085, -0.012, Math.sin(heading) * out * 0.085];
    const open = ease(born + 0.4, born + 0.85, growth);
    const height = between(random, 0.075, 0.15) * swell(age, 0.3) * lerp(0.7, 1, growth);
    const pitch = 1.54 - out * between(random, 0.2, 0.55);
    const path = bend(from, 3, height, () => heading, (t) => pitch + 0.12 * t);
    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 5,
        radius: (t) => lerp(0.0065, 0.009, t) * lerp(0.5, 1, age),
        color: (t) => mix(SHEATH, mix(colors.throat, colors.petal, 0.5), ease(0.3, 1, t) * 0.7),
        glow: 0.08,
      });
      const up = unit(subtract(path[3]!, path[2]!));
      addGoblet(shape, random, path[3]!, up, between(random, 0.125, 0.155) * swell(age, 0.45), open, colors);
    });
  }
  return shape.build();
}

/** A thin leaf with a white line along its middle. */
function addLeaf(shape: ShapeBuilder, from: Vec3, path: readonly Vec3[], shade: number, age: number): void {
  const across = sideOf(unit(subtract(path[2]!, path[0]!)));
  const width = 0.0085 * lerp(0.6, 1, age);
  const last = path.length - 1;
  const rows = path.map((at, i) => {
    const forward = unit(subtract(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
    const face = cross(across, forward);
    const w = width * [0.7, 0.95, 1, 0.9, 0.65, 0.06][i]!;
    return [-1, -0.3, 0.3, 1].map((edge) => along(along(at, across, edge * w), face, Math.abs(edge) * w * 0.5));
  });
  shape.leaf(from, () =>
    sheet(shape, rows, {
      soften: [0, 0.7, 0],
      color: (row, column) => {
        const t = row / last;
        const green = mix(DEEP, LEAF, clamp(t * 1.1 + shade - 0.2));
        return column === 1 || column === 2 ? mix(green, STRIPE, 0.75 * ease(0, 0.3, t)) : green;
      },
    }),
  );
}

/** Six petals, three inside three, around orange stigmas. */
function addGoblet(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number, colors: Colors): void {
  const way = around(up);
  const spin = random() * 6;
  const wide = between(random, 0.55, 1.1);
  const lines = Math.floor(random() * 1e6);
  for (let p = 0; p < 6; p++) {
    const inner = p % 2 === 0;
    const length = size * (inner ? 0.94 : 1) * between(random, 0.96, 1.04);
    const lean = between(random, -0.05, 0.05);
    petal(shape, at, up, way(spin + (p / 6) * Math.PI * 2), {
      length,
      from: 0.004 + (inner ? 0 : size * 0.012),
      steps: 5,
      // Broadest above the middle, with a rounded point.
      width: (t) => length * lerp(0.2, 0.27, open) * [0.22, 0.62, 0.95, 1, 0.74, 0.14][Math.round(t * 5)]!,
      // It bulges out from the stem, and closes at the top for as long as it is a bud.
      lean: (t) => lerp(0.5 - 1.0 * t, 0.72 - 0.42 * t + 0.35 * t ** 3, open * wide) + lean,
      cup: 0.5,
      color: (t, edge) => {
        const line = (noise(lines + p, edge * 7 + 20, t * 1.5, 0) - 0.35) * colors.veins * 2 * (1 - t * 0.5);
        const color = mix(mix(colors.throat, colors.petal, ease(0, 0.42, t)), colors.rim, ease(0.45, 1, t) * 0.7 + Math.abs(edge) * 0.2);
        return mix(color, colors.vein, clamp(line) + (edge === 0 ? colors.veins * 0.5 * (1 - t) : 0));
      },
      soften: [0, 0.35, 0],
      glow: 0.2,
    });
  }
  const heart = ease(0.1, 0.7, open);
  if (heart <= 0) return;
  for (let s = 0; s < 3; s++) {
    const out = way(spin + 0.5 + (s / 3) * Math.PI * 2);
    const start = along(at, up, size * 0.12);
    const tip = add(start, add(scale(up, size * 0.55 * heart), scale(out, size * 0.13 * heart)));
    tube(shape, [start, mix(start, tip, 0.6), tip, along(tip, up, size * 0.03)], {
      sides: 4,
      radius: (_, i) => size * [0.012, 0.018, 0.04, 0.012][i]! * heart,
      color: () => SAFFRON,
      glow: 0.25,
    });
  }
}
