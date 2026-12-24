import { createRandom, deriveSeed } from "../random";
import { floret, overBall, swell } from "../shapes/flower";
import { along, bend, between, blade, clamp, ease, GOLDEN, lathe, lerp, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { seeding } from "../shapes/seedlings";
import type { Species } from "../species";

export default {
  label: "Sea thrift",
  group: "flowers",
  foot: 0.11,
  sways: 0.6,
  rustle: { brushes: 5, spread: 0.18, frequency: 4000, fade: 0.028, level: 0.09 },
  grow: seeding(thrift, 0.11),
} satisfies Species;

const INSIDE = linear("#445534");
const DEEP = linear("#55693f");
const LEAF = linear("#7c9160");
const FRESH = linear("#a9b983");
const STALK = linear("#8f9166");
const BLUSH = linear("#9a7462");
const PAPER = linear("#b39a7c");
const BUD = linear("#99597a");
const FLOWER = { rose: linear("#b56a8c"), pale: linear("#c593ae") };
const LIGHT = linear("#e0c0ce");

/** A tight cushion of narrow leaves, with round flower heads on bare stalks. */
function thrift(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.15, 0.15);
  const wide = between(whole, 0.9, 1.12);
  const tall = between(whole, 0.85, 1.2);
  const stalks = Math.round(between(whole, 10, 18));
  const flower = mix(FLOWER.rose, FLOWER.pale, whole());
  const leaves = 280;
  const cushion = lerp(0.4, 1, ease(-0.25, 0.8, growth)) * wide;

  // A dark body inside, so that nobody sees through the cushion.
  lathe(shape, [0, -0.015, 0], [[0.066, 0], [0.056, 0.022], [0.034, 0.04], [0, 0.048]].map(([r, h]) => [r! * cushion, h! * cushion] as const), {
    sides: 9,
    color: (t) => mix(INSIDE, DEEP, t),
  });
  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.5) / leaves);
    // New leaves come up between the old ones, everywhere at once.
    const born = -0.75 + ((i * 0.618) % 1) * 0.95;
    const age = ease(born, born + 0.6, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const from: Vec3 = [Math.cos(around) * out * 0.05 * cushion, (0.035 * (1 - out ** 2) - 0.012) * cushion, Math.sin(around) * out * 0.05 * cushion];
    const pitch = 1.52 - out ** 1.3 * 1.2 + between(random, -0.25, 0.25);
    const length = between(random, 0.065, 0.105) * swell(age, 0.4) * lerp(0.6, 1, cushion);
    const heading = around + between(random, -0.5, 0.5);
    const path = bend(from, 2, length, () => heading, (t) => pitch - 0.35 * t);
    const shade = clamp(0.5 + tint + between(random, -0.3, 0.3));
    shape.leaf(from, () =>
      blade(shape, path, {
        width: (t) => 0.0038 * lerp(0.6, 1, age) * (1 - t * 0.25),
        fold: 0.4,
        soften: [0, 0.9, 0],
        color: (t) => mix(mix(INSIDE, LEAF, clamp(0.15 + t * 1.6 + shade * 0.5)), FRESH, clamp(t * 0.9 - 0.45 + shade * 0.4)),
      }),
    );
  }

  for (let i = 0; i < stalks; i++) {
    const random = createRandom(deriveSeed(seed, i + 501));
    const born = between(random, 0.15, 0.42);
    const age = ease(born, born + 0.5, growth);
    if (age <= 0) continue;
    const out = Math.sqrt((i + 0.4) / stalks);
    const around = turn + 0.5 + i * GOLDEN + between(random, -0.4, 0.4);
    const from: Vec3 = [Math.cos(around) * out * 0.055, 0.015, Math.sin(around) * out * 0.055];
    const pitch = 1.53 - out * between(random, 0.25, 0.6);
    const wave = between(random, -0.3, 0.3);
    const length = between(random, 0.17, 0.29) * tall * lerp(1, 0.88, out) * swell(age, 0.2);
    const path = bend(from, 5, length, (t) => around + wave * t, (t) => pitch + wave * Math.sin(t * 4) * 0.5);
    const bloom = ease(0.55, 0.92, growth - between(random, 0, 0.12));
    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 3,
        radius: () => 0.0028 * lerp(0.5, 1, age),
        color: (t) => mix(mix(DEEP, STALK, t * 1.5), BLUSH, 0.5 * ease(0.5, 1, t)),
      });
      const up = unit(subtract(path[5]!, path[4]!));
      addHead(shape, random, path[5]!, up, between(random, 0.022, 0.032) * age * lerp(0.42, 1, bloom), bloom, mix(flower, LIGHT, random() * 0.25));
    });
  }
  return shape.build();
}

/** A ball of small flowers over a papery collar. */
function addHead(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, bloom: number, flower: Vec3): void {
  const middle = along(at, up, size * 0.5);
  lathe(shape, at, [[0.1, -0.18], [0.55, 0], [0.68, 0.3], [0.58, 0.68], [0, 0.95]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 7,
    up,
    color: (t) => mix(PAPER, mix(BUD, flower, 0.5 * bloom), ease(0.2, 0.6, t)),
  });
  overBall(25, up, -0.36, (out, height) => {
    // The ones at the side open first, and the top follows.
    const open = ease(0, 0.7, bloom * 1.3 - Math.max(height, 0) * 0.3);
    const own = mix(flower, LIGHT, random() * 0.35);
    // Broader than it is high.
    const place = along(along(middle, out, size * lerp(0.58, 0.76, open)), up, -height * size * 0.2);
    floret(shape, place, unit(along(out, up, 0.25)), {
      size: size * between(random, 0.34, 0.5) * lerp(0.5, 1, open),
      // Open ones curve back around the ball, which hides their undersides.
      cup: lerp(0.6, -0.08, open) + between(random, -0.1, 0.1),
      spin: random() * 6,
      eye: mix(BUD, own, 0.2),
      rim: mix(BUD, mix(own, LIGHT, 0.2 + 0.25 * height), 0.15 + 0.85 * open),
      soften: [0, 0.4, 0],
    });
  });
}
