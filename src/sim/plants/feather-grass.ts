import { createRandom, deriveSeed } from "../random";
import { along, bend, between, clamp, ease, GOLDEN, lerp, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { strand } from "../shapes/strand";
import type { Species } from "../species";

export default {
  label: "Feather grass",
  group: "grasses",
  foot: 0.08,
  rustle: { brushes: 5, spread: 0.3, frequency: 4200, fade: 0.05, level: 0.07 },
  grow: featherGrass,
} satisfies Species;

const ROOT = linear("#4b4c2c");
const LEAF = linear("#8f9c62");
const TIP = linear("#c3c394");
const STEM = linear("#a9a56c");
const SILVER = linear("#cccbbb");
const WHITE = linear("#f6f3e8");
const STRAW = linear("#cbb98a");

/** Light goes right through the hairs, so they all face the sky and none has a dark side. */
const SHEEN: Vec3 = [0, 1.9, 0];

const BLADES = 100;

/** Turns a heading towards another by a share of the way. */
const towards = (from: number, to: number, share: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** Stipa: hair-fine leaves, and over them long feathered plumes that a breeze has combed one way. */
function featherGrass(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const wind = whole() * Math.PI * 2;
  // All of it stretches a little to the end, also after its last stem has come up.
  const size = between(whole, 0.88, 1.08) * lerp(0.93, 1, growth);
  const tint = between(whole, -0.15, 0.15);
  const stems = 13 + Math.floor(whole() * 5);

  for (let i = 0; i < BLADES; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.5) / BLADES);
    const born = (1 - out) * 0.55 - 0.34 + random() * 0.08;
    const age = ease(born, born + 0.6, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.4, 0.4);
    const from: Vec3 = [Math.cos(around) * out * 0.055, -0.015, Math.sin(around) * out * 0.055];
    const arch = lerp(0.35, 1.35, out * between(random, 0.7, 1.1)) * lerp(0.6, 1, age);
    const length = size * between(random, 0.24, 0.4) * lerp(0.3, 1, age);
    const path = bend(from, 5, length, (t) => towards(around, wind, 0.5 * t), (t) => 1.5 - out * 0.3 - arch * t ** 1.3);
    const dry = random() < 0.16 ? 0.7 : 0;
    const shade = tint + between(random, -0.2, 0.2);
    const width = 0.0036 * between(random, 0.8, 1.2) * lerp(0.7, 1, age);
    const roll = around + Math.PI / 2 + between(random, -0.9, 0.9);
    shape.leaf(from, () =>
      strand(shape, path, {
        side: [Math.cos(roll), 0, Math.sin(roll)],
        width: (t) => width * (1 - t ** 2.2),
        soften: [0, 0.9, 0],
        color: (t) => mix(mix(mix(ROOT, LEAF, t * 2.4), TIP, ease(0.35, 1, t) + shade), STRAW, dry),
      }),
    );
  }

  for (let i = 0; i < stems; i++) {
    const random = createRandom(deriveSeed(seed, 500 + i));
    const late = (i / stems) * 0.24;
    const up = ease(0.28 + late, 0.74 + late, growth);
    if (up <= 0) continue;
    const ripe = ease(0.42 + late, 0.76 + late, growth);
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const out = Math.sqrt((i + 0.5) / stems);
    const foot: Vec3 = [Math.cos(around) * out * 0.04, -0.015, Math.sin(around) * out * 0.04];
    const tilt = out * between(random, 0.1, 0.32);
    const tall = size * between(random, 0.3, 0.5) * up;
    const path = bend(foot, 4, tall, (t) => towards(around, wind, 0.15 + t), (t) => Math.PI / 2 - tilt - 0.3 * t * t);
    const top = path.at(-1)!;
    const ahead = subtract(top, path.at(-2)!);
    const heading = Math.atan2(ahead[2], ahead[0]);
    const plumes = 3 + Math.floor(random() * 2);
    shape.leaf(foot, () => {
      strand(shape, [...path, along(top, ahead, 0.4)], { width: () => 0.0024, color: (t) => mix(ROOT, STEM, t * 2), soften: [0, 0.6, 0] });
      for (let p = 0; p < plumes; p++) {
        const start = path[path.length - 1 - (p % 2)]!;
        const length = size * between(random, 0.3, 0.46) * lerp(0.12, 1, ripe) * up;
        const spread = between(random, -0.6, 0.6);
        const pitch = between(random, 1.05, 1.35);
        const droop = between(random, 0.9, 1.5) * lerp(0.3, 1, ripe);
        const wave = random() * Math.PI * 2;
        const plume = bend(
          start,
          7,
          length,
          (t) => towards(heading, wind, clamp(t * 2.2)) + spread * (1 - t * 0.5),
          (t) => pitch - droop * t ** 0.9 + 0.1 * Math.sin(t * 5 + wave),
        );
        addPlume(shape, plume, random, ripe, between(random, -0.3, 0.3));
      }
    });
  }
  return shape.build();
}

/** A long awn with silky hairs down both sides. */
function addPlume(shape: ShapeBuilder, path: readonly Vec3[], random: () => number, ripe: number, light: number): void {
  const last = path.length - 1;
  const color = (t: number) => mix(mix(STEM, SILVER, 0.2 + t * 2.5), WHITE, t * 0.9 + light);
  strand(shape, path, { width: (t) => 0.0042 * ripe * Math.min(1, 0.3 + t * 3) * (1 - t ** 3), color, soften: SHEEN, glow: 0.16 });
  for (let i = 1; i < last; i++) {
    const forward = unit(subtract(path[i + 1]!, path[i - 1]!));
    const across = sideOf(forward);
    const t = i / last;
    for (const hand of [-1, 1]) {
      const at = along(path[i]!, subtract(path[i + 1]!, path[i]!), random() * 0.7);
      const long = 0.042 * between(random, 0.75, 1.2) * ripe * (1 - 0.5 * t);
      const tip = along(along(along(at, forward, long), across, hand * long * 0.5), [0, 1, 0], between(random, -0.25, 0.1) * long);
      strand(shape, [at, tip], { width: () => 0.003, side: across, color: () => color(t), soften: SHEEN, glow: 0.16 });
    }
  }
}
