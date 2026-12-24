import { createRandom, deriveSeed } from "../random";
import { flake, swell } from "../shapes/flower";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Edelweiss",
  group: "flowers",
  turns: "evergreen",
  foot: 0.08,
  sways: 0.3,
  rustle: { brushes: 4, spread: 0.2, frequency: 2600, fade: 0.034, level: 0.08 },
  grow: seeding(edelweiss, 0.08),
} satisfies Species;

const DEEP = linear("#5f6d50");
const LEAF = linear("#8f9c7c");
/** The down that covers the whole plant. */
const FELT = linear("#c6cbb4");
const WOOL = linear("#dcddd8");
const SHADE = linear("#96a088");
const HEART = linear("#b9a672");
const HEART_TOP = linear("#7d6a45");

/** Rosettes of felted leaves, and short stems that each end in one woolly star. */
function edelweiss(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.85, 1.2);
  const tint = between(whole, -0.15, 0.15);
  const warmth = whole() * 0.35;
  const leaves = Math.round(between(whole, 30, 38));
  const stems = Math.round(between(whole, 6.6, 11.4));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.5) / leaves);
    const born = lerp(-0.7, 0.1, out);
    const age = ease(born, born + 0.85, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(around) * out * 0.034, -0.012, Math.sin(around) * out * 0.034];
    const pitch = lerp(1.35, 0.6, out) + between(random, -0.12, 0.12);
    const length = between(random, 0.09, 0.135) * lerp(1, 0.9, out) * swell(age, 0.4);
    const sway = between(random, -0.4, 0.4);
    const path = bend(from, 4, length, (t) => around + sway * t, (t) => pitch - 0.6 * t * t);
    const shade = clamp(0.5 + tint + between(random, -0.25, 0.25));
    shape.leaf(from, () =>
      blade(shape, path, {
        // Broadest beyond the middle, with a blunt tip.
        width: (t) => 0.0105 * lerp(0.6, 1, age) * lerp(0.4, 1, ease(0, 0.6, t)),
        fold: 0.3,
        soften: [0, 0.9, 0],
        color: (t, edge) => mix(mix(DEEP, LEAF, clamp(t * 1.3 + shade - 0.3)), FELT, clamp(t * 0.35 + Math.abs(edge) * 0.3 - 0.1 + shade * 0.3)),
      }),
    );
  }

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    const born = between(random, 0.05, 0.28);
    const age = ease(born, born + 0.65, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.35) / stems);
    const around = turn + 0.9 + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(around) * out * 0.026, -0.01, Math.sin(around) * out * 0.026];
    const pitch = 1.52 - out * between(random, 0.4, 0.7);
    const open = ease(0.52, 0.9, growth - between(random, 0, 0.1));
    const length = between(random, 0.13, 0.25) * tall * lerp(1.05, 0.85, out) * swell(age, 0.25) * lerp(0.7, 1, growth) * lerp(0.86, 1, open);
    const path = bend(from, 4, length, () => around, (t) => pitch + 0.3 * out * t);
    shape.leaf(from, () => {
      tube(shape, path, { sides: 3, radius: (t) => lerp(0.0048, 0.0038, t) * lerp(0.5, 1, age), color: (t) => mix(LEAF, FELT, t) });
      addStemLeaves(shape, random, path, age);
      const up = unit(add(subtract(path[4]!, path[3]!), [Math.cos(around) * 0.02 * out, 0.02, Math.sin(around) * 0.02 * out]));
      addStar(shape, random, path[4]!, up, between(random, 0.05, 0.068) * swell(age, 0.35), open, mix(WOOL, HEART, warmth * random() * 0.6));
    });
  }
  return shape.build();
}

/** Narrow leaves that climb the stem and hug it. */
function addStemLeaves(shape: ShapeBuilder, random: () => number, path: readonly Vec3[], age: number): void {
  for (let l = 0; l < 7; l++) {
    const t = lerp(0.12, 0.88, l / 6) * 4;
    const step = Math.floor(t);
    const forward = unit(subtract(path[step + 1]!, path[step]!));
    const at = along(path[step]!, subtract(path[step + 1]!, path[step]!), t - step);
    const side = sideOf(forward);
    const angle = l * GOLDEN + between(random, -0.3, 0.3);
    const out = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    flake(shape, at, along(out, forward, 1), along(forward, out, -0.6), {
      length: between(random, 0.034, 0.048) * age,
      width: 0.0052 * age,
      ridge: 0.3,
      root: LEAF,
      edge: mix(LEAF, FELT, 0.5),
      tip: FELT,
      soften: [0, 0.8, 0],
    });
  }
}

/** Woolly leaves of uneven length in a star, with a cluster of small round flower heads in the middle. */
function addStar(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, open: number, wool: Vec3): void {
  const right = sideOf(up);
  const front = cross(right, up);
  const around = (angle: number) => add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
  const spin = random() * Math.PI * 2;
  const points = 6 + Math.floor(random() * 3);
  const bract = mix(FELT, wool, lerp(0.25, 1, open));

  for (const inner of [false, true]) {
    const count = inner ? points - 1 : points;
    for (let i = 0; i < count; i++) {
      const out = around(spin + ((i + (inner ? 0.5 : 0) + between(random, -0.16, 0.16)) / count) * Math.PI * 2);
      const length = size * between(random, 0.82, 1.15) * (inner ? 0.66 : 1) * lerp(0.6, 1, open);
      // Closed around the bud at first, then flat, with the tips bent down a little.
      const rise = lerp(1.35, inner ? 0.38 : 0.12, open) + between(random, -0.08, 0.1);
      const path: Vec3[] = [along(at, out, size * 0.04)];
      for (let step = 0; step < 4; step++) {
        const pitch = rise - 0.14 * step * open;
        path.push(along(along(path[step]!, out, (Math.cos(pitch) * length) / 4), up, (Math.sin(pitch) * length) / 4));
      }
      blade(shape, path, {
        side: cross(out, up),
        width: (t) => size * (inner ? 0.125 : 0.15) * lerp(0.7, 1, open) * [0.55, 0.95, 1, 0.75, 0][Math.round(t * 4)]!,
        fold: 0.3,
        soften: [0, 0.35, 0],
        // Greener towards the middle, and a soft crease along each.
        color: (t, edge) => mix(mix(SHADE, bract, ease(0, 0.6, t)), SHADE, edge === 0 ? 0.5 * (1 - t) : 0),
      });
    }
  }

  const heads = 6;
  for (let i = 0; i < heads; i++) {
    const first = i === 0;
    const out = around(spin + (i / (heads - 1)) * Math.PI * 2);
    const r = size * (first ? 0.115 : between(random, 0.085, 0.108)) * lerp(0.6, 1, open);
    const base = along(along(at, out, first ? 0 : size * 0.18 * lerp(0.6, 1, open)), up, size * (first ? 0.1 : 0.055));
    lathe(shape, base, [[r * 0.8, 0], [r * 0.95, r * 0.9], [0, r * 1.6]], {
      sides: 6,
      up,
      color: (t) => mix(mix(SHADE, wool, 0.5), t > 0.9 ? mix(HEART, HEART_TOP, 0.55) : HEART, ease(0, 0.5, t)),
    });
  }
}
