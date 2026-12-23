import { createRandom, deriveSeed } from "../random";
import { flake, swell } from "../shapes/flower";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Lavender",
  group: "flowers",
  turns: "evergreen",
  foot: 0.1,
  rustle: { brushes: 6, spread: 0.24, frequency: 3500, fade: 0.032, level: 0.1 },
  grow: lavender,
} satisfies Species;

const WOOD = linear("#5d5442");
const DEEP = linear("#53624a");
const LEAF = linear("#8a9a7c");
const FRESH = linear("#b9c3a3");
const STALK = linear("#9ba586");
const CALYX = linear("#6d6490");
const FLOWER = { blue: linear("#8582c0"), violet: linear("#a184bf") };
const PALE = linear("#cdc4e8");

const SHOOTS = 30;
/** Leaves on each shoot, in pairs that cross. */
const LEAVES = 6;
const WHORLS = 6;

/** A grey-green mound of short leafy shoots, with the flower stalks fanning out high above it. */
function lavender(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tall = between(whole, 0.86, 1.14);
  const stalks = Math.round(between(whole, 19, 27));
  const lean = { towards: whole() * Math.PI * 2, by: whole() * 0.18 };
  const tint = between(whole, -0.15, 0.15);
  const flower = mix(FLOWER.blue, FLOWER.violet, whole());

  for (let i = 0; i < SHOOTS; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.3) / SHOOTS);
    const born = lerp(-0.6, 0.15, out);
    const age = ease(born, born + 0.8, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const pitch = 1.5 - out * between(random, 0.7, 1.05);
    const length = between(random, 0.1, 0.15) * tall * swell(age, 0.3);
    const from: Vec3 = [Math.cos(around) * out * 0.06, -0.015, Math.sin(around) * out * 0.06];
    const path = bend(from, 2, length, () => around, (t) => pitch + 0.35 * out * t);
    const shade = clamp(0.5 + tint + between(random, -0.25, 0.25));
    shape.leaf(from, () => {
      tube(shape, path, { sides: 3, radius: (t) => lerp(0.0055, 0.0025, t) * lerp(0.5, 1, age), color: (t) => mix(WOOD, DEEP, t) });
      for (let l = 0; l < LEAVES; l++) {
        const t = lerp(0.3, 1, l / (LEAVES - 1));
        const at = t < 0.5 ? along(path[0]!, subtract(path[1]!, path[0]!), t * 2) : along(path[1]!, subtract(path[2]!, path[1]!), t * 2 - 1);
        const heading = around + l * 1.9 + between(random, -0.4, 0.4);
        const rise = lerp(0.6, 1.2, t) + between(random, -0.15, 0.2);
        const reach = between(random, 0.085, 0.135) * tall * swell(age, 0.4);
        const leaf = bend(at, 2, reach, () => heading, (s) => rise - 0.35 * s);
        blade(shape, leaf, {
          width: (s) => 0.0058 * lerp(0.6, 1, age) * (s === 0 ? 0.55 : 1 - s * 0.3),
          fold: 0.35,
          soften: [0, 0.9, 0],
          color: (s) => mix(mix(DEEP, LEAF, clamp(0.15 + t * 0.35 + s * 0.6 + shade - 0.5)), FRESH, clamp(s * 0.55 + t * 0.3 - 0.3 + shade * 0.3)),
        });
      }
    });
  }

  for (let i = 0; i < stalks; i++) {
    const random = createRandom(deriveSeed(seed, i + 101));
    const out = Math.sqrt((i + 0.4) / stalks);
    const born = between(random, 0.22, 0.42);
    const age = ease(born, born + 0.5, growth);
    if (age <= 0) continue;
    const around = turn + 1 + i * GOLDEN + between(random, -0.35, 0.35);
    const pitch = 1.53 - out * between(random, 0.35, 0.62) + lean.by * Math.cos(around - lean.towards);
    const length = between(random, 0.33, 0.5) * tall * lerp(1, 0.86, out) * swell(age, 0.15);
    const from: Vec3 = [Math.cos(around) * out * 0.045, 0.01, Math.sin(around) * out * 0.045];
    const sag = between(random, -0.35, 0.4) * out;
    const path = bend(from, 4, length, () => around, (t) => pitch - sag * t);
    const bloom = ease(0.55, 0.92, growth - between(random, 0, 0.06));
    shape.leaf(from, () => {
      tube(shape, path, { sides: 3, radius: (t) => lerp(0.0034, 0.002, t) * lerp(0.5, 1, age), color: (t) => mix(DEEP, STALK, 0.3 + t) });
      addSpike(shape, random, path[4]!, unit(subtract(path[4]!, path[3]!)), between(random, 0.075, 0.115) * tall * age * lerp(0.45, 1, bloom), bloom, mix(flower, PALE, random() * 0.25));
    });
  }
  return shape.build();
}

/** Whorls of buds around the top of a stalk. The lowest often stands apart from the others. */
function addSpike(shape: ShapeBuilder, random: () => number, from: Vec3, up: Vec3, length: number, bloom: number, flower: Vec3): void {
  const side = sideOf(up);
  const front = cross(side, up);
  const apart = random() < 0.6 ? 0.22 : 0.08;
  const size = (length / 0.1) * lerp(0.85, 1, bloom);
  const green = mix(DEEP, STALK, 0.6);
  tube(shape, [from, along(from, up, length)], { sides: 3, radius: (t) => lerp(0.0045, 0.001, t) * size, color: () => mix(green, CALYX, bloom) });
  for (let w = 0; w < WHORLS; w++) {
    const t = w === 0 ? 0 : lerp(apart, 0.93, (w - 1) / (WHORLS - 2));
    const at = along(from, up, length * t);
    // Fullest just above its foot, and coming to a point.
    const full = size * (w === 0 ? 0.85 : 1.1 - 0.5 * t ** 2);
    for (let b = 0; b < 6; b++) {
      const angle = ((b + (w % 2) * 0.5) / 6) * Math.PI * 2 + between(random, -0.15, 0.15);
      const out = add(scale(side, Math.cos(angle)), scale(front, Math.sin(angle)));
      const open = bloom * between(random, 0.6, 1);
      flake(shape, along(at, out, 0.002 * size), along(scale(out, lerp(0.45, 0.85, open)), up, 1), out, {
        length: between(random, 0.019, 0.025) * full,
        width: lerp(0.0045, 0.0068, open) * full,
        widest: lerp(0.45, 0.66, open),
        root: mix(green, CALYX, bloom),
        edge: mix(mix(green, STALK, 0.5), flower, bloom),
        tip: mix(STALK, mix(flower, PALE, 0.65 * open), bloom),
        soften: along([0, 0.6, 0], out, 0.6),
      });
    }
  }
}
