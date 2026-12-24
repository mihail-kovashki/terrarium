import { createRandom, deriveSeed } from "../random";
import { around, petal } from "../shapes/corolla";
import { swell } from "../shapes/flower";
import { along, bend, between, clamp, cross, ease, GOLDEN, lathe, lerp, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Tulips",
  group: "flowers",
  foot: 0.13,
  rustle: { brushes: 5, spread: 0.22, frequency: 2100, fade: 0.042, level: 0.1 },
  grow: seeding(tulip, 0.13),
} satisfies Species;

const DEEP = linear("#4f705c");
const LEAF = linear("#7a9a82");
const BLOOM = linear("#a9c0a6");
const STALK = linear("#8ca97e");
const GREEN = linear("#90a860");
const STAMEN = linear("#3a2c33");
const PISTIL = linear("#c9cf8e");

/** From the foot of a petal, along its body, to its rim. */
const COLORS: readonly (readonly [foot: Vec3, body: Vec3, rim: Vec3])[] = [
  ["#c98a35", "#a8302e", "#c0503f"],
  ["#c0a03a", "#e3b53a", "#efd06a"],
  ["#e6d2b8", "#d07f98", "#ebb6c0"],
  ["#c9cf9c", "#ebe6d8", "#f4f1e8"],
  ["#4a2a44", "#4d2140", "#7a3f63"],
].map((row) => row.map(linear) as [Vec3, Vec3, Vec3]);

/** A small group of upright tulips, all of one colour, each with a few broad leaves around its foot. */
function tulip(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.88, 1.12);
  const tint = between(whole, -0.15, 0.15);
  const colors = COLORS[Math.floor(whole() * COLORS.length)]!;
  const count = 5 + Math.floor(whole() * 4);

  for (let i = 0; i < count; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.15) / count);
    const heading = turn + i * GOLDEN + between(random, -0.25, 0.25);
    const from: Vec3 = [Math.cos(heading) * out * 0.105, -0.015, Math.sin(heading) * out * 0.105];
    const born = -0.45 + (i / count) * 0.3;
    const age = ease(born, born + 0.95, growth);

    const leaves = 3;
    for (let l = 0; l < leaves; l++) {
      const unfolds = born - 0.2 + l * 0.12;
      const own = ease(unfolds, unfolds + 0.9, growth);
      if (own <= 0) continue;
      // The lowest leaf is the largest, and they lean away from the others.
      const side = heading + (l === 0 ? 0 : l === 1 ? 2.3 : -2.3) + between(random, -0.5, 0.5);
      addLeaf(shape, random, from, side, between(random, 0.3, 0.41) * tall * lerp(1, 0.78, l / 2), own, clamp(0.5 + tint + between(random, -0.3, 0.3)));
    }

    const open = ease(0.55, 0.95, growth - (i / count) * 0.08);
    const length = between(random, 0.4, 0.57) * tall * swell(age, 0.12) * lerp(0.72, 1, growth);
    const pitch = 1.55 - out * between(random, 0.05, 0.2);
    const wave = between(random, -0.2, 0.2);
    const path = bend(from, 5, length, () => heading, (t) => pitch + wave * Math.sin(t * 4));
    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 5,
        radius: (t) => lerp(0.0105, 0.008, t) * lerp(0.5, 1, age),
        color: (t) => mix(DEEP, STALK, 0.3 + t * 0.8),
      });
      const up = unit(subtract(path[5]!, path[4]!));
      const size = between(random, 0.125, 0.15) * swell(age, 0.3) * lerp(0.7, 1, ease(0.35, 0.8, growth));
      addFlower(shape, random, path[5]!, up, size, open, ease(0.3, 0.62, growth - (i / count) * 0.06), colors);
    });
  }
  return shape.build();
}

/** A broad leaf that holds the stem at its foot and waves a little along its edges. */
function addLeaf(shape: ShapeBuilder, random: () => number, from: Vec3, heading: number, full: number, age: number, shade: number): void {
  const steps = 7;
  const length = full * swell(age, 0.42);
  const pitch = between(random, 1.3, 1.45);
  const droop = between(random, 0.35, 1.25) * lerp(0.3, 1, age);
  const twist = between(random, -0.5, 0.5);
  const phase = random() * 6;
  const path = bend(from, steps, length, (t) => heading + twist * t, (t) => pitch - droop * t ** 1.8);
  const across = sideOf(unit(subtract(path[4]!, path[0]!)), [-Math.sin(heading), 0, Math.cos(heading)]);
  const width = full * between(random, 0.125, 0.16) * lerp(0.55, 1, age);
  const rows = path.map((at, i) => {
    const t = i / steps;
    const forward = unit(subtract(path[Math.min(i + 1, steps)]!, path[Math.max(i - 1, 0)]!));
    const face = cross(across, forward);
    const w = width * [0.55, 0.85, 1, 1, 0.88, 0.67, 0.38, 0.04][i]!;
    // Rolled around the stem at its foot, and flatter further up.
    const fold = lerp(0.9, 0.3, ease(0, 0.6, t));
    return [-1, -0.5, 0, 0.5, 1].map((edge) => {
      const wave = Math.sin(phase + t * 9 + edge * 1.5) * 0.16 * Math.abs(edge) * t;
      return along(along(at, across, edge * w), face, (edge * edge * fold + wave) * w);
    });
  });
  shape.leaf(from, () =>
    sheet(shape, rows, {
      soften: [0, 0.15, 0],
      glow: 0.16,
      color: (row, column) => {
        const t = row / steps;
        const green = mix(DEEP, LEAF, clamp(t * 1.2 + shade * 0.8 - 0.15));
        return mix(green, BLOOM, clamp(t * 0.3 + (column % 4 === 0 ? 0.3 : column === 2 ? 0.12 : 0) + shade * 0.3 - 0.15));
      },
    }),
  );
}

/** Six petals in an egg that is open at the top. While it is a bud they are green. */
function addFlower(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number, ripe: number, [foot, body, rim]: (typeof COLORS)[number]): void {
  const way = around(up);
  const spin = random() * 6;
  const wide = between(random, -0.3, 1);
  const flames = Math.floor(random() * 1e6);
  for (let p = 0; p < 6; p++) {
    const inner = p % 2 === 0;
    const length = size * (inner ? 1 : 0.97) * between(random, 0.96, 1.05);
    const lean = between(random, -0.05, 0.05);
    petal(shape, along(at, up, -0.004), up, way(spin + (p / 6) * Math.PI * 2), {
      length,
      from: 0.003 + (inner ? 0 : size * 0.02),
      steps: 6,
      width: (t) => length * lerp(0.2, 0.3, open) * [0.34, 0.8, 1, 1, 0.88, 0.6, 0.12][Math.round(t * 6)]!,
      // Out at once, straight up along its side, and in again at the top.
      lean: (t) => lerp(0.75 - 1.35 * t, 1.3 - 3.0 * t + 1.6 * t * t, open) + lean + open * wide * 0.16 * t,
      cup: 0.42,
      color: (t, edge) => {
        const flame = (noise(flames + p, edge * 5 + 9, t * 1.6, 0) - 0.5) * 0.4;
        const color = mix(mix(foot, body, ease(0, 0.3, t)), rim, clamp(ease(0.55, 1, t) * 0.6 + edge * edge * 0.45 + flame));
        return mix(mix(GREEN, color, clamp(ripe * 1.4 - (1 - t) * 0.4)), GREEN, edge === 0 && !inner ? 0.18 * (1 - t) : 0);
      },
      soften: [0, 0.3, 0],
      glow: 0.18,
    });
  }
  const heart = ease(0.3, 0.8, open);
  if (heart <= 0) return;
  lathe(shape, at, [[0.05, 0.1], [0.06, 0.4], [0.075, 0.44], [0, 0.48]].map(([r, h]) => [r! * size * heart, h! * size * heart] as const), { sides: 5, up, color: () => PISTIL });
  for (let s = 0; s < 6; s++) {
    const out = way(spin + 0.5 + (s / 6) * Math.PI * 2);
    const start = along(along(at, up, size * 0.12), out, size * 0.05);
    const tip = along(along(start, up, size * 0.22 * heart), out, size * 0.06 * heart);
    tube(shape, [start, tip, along(tip, up, size * 0.09 * heart)], { sides: 3, radius: (_, i) => size * [0.008, 0.026, 0.008][i]! * heart, color: () => STAMEN });
  }
}
