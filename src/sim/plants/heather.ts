import { createRandom, deriveSeed } from "../random";
import { flake, swell } from "../shapes/flower";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Heather",
  group: "flowers",
  turns: "evergreen",
  foot: 0.1,
  sways: 0.4,
  rustle: { brushes: 6, spread: 0.2, frequency: 3900, fade: 0.026, level: 0.1 },
  grow: heather,
} satisfies Species;

const WOOD = linear("#5f4a3a");
const SHADE = linear("#3f4a2c");
const LEAF = linear("#6f7d45");
const FRESH = linear("#a3aa66");
const BUD = linear("#744569");
const FLOWER = { purple: linear("#a472ac"), pink: linear("#c47f9f") };
const PALE = linear("#dfbdd6");

/** Sprigs on each branch. */
const SPRIGS = 4;
/** Leaves and flowers on each sprig. They are the same pieces: the upper ones turn from leaf to flower. */
const PIECES = 17;

/** What one bush has in common. */
interface Bush {
  growth: number;
  flower: Vec3;
  /** How far down each sprig flowers. */
  flowering: number;
  tint: number;
}

/** A low bush. Woody branches lean out and turn up, and each carries a few upright sprigs. */
function heather(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const branches = Math.round(between(whole, 21, 26));
  const tall = between(whole, 0.85, 1.15);
  const wide = between(whole, 0.85, 1.15);
  const lean = { towards: whole() * Math.PI * 2, by: whole() * 0.2 };
  const bush: Bush = {
    growth,
    flower: mix(FLOWER.purple, FLOWER.pink, whole()),
    flowering: between(whole, 0.5, 0.68),
    tint: between(whole, -0.15, 0.15),
  };

  for (let i = 0; i < branches; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.3) / branches);
    // The bush widens as it grows, so the outermost branches are the youngest.
    const born = lerp(-0.5, 0.3, out) + between(random, -0.05, 0.05);
    const age = ease(born, born + 0.68, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const length = between(random, 0.14, 0.2) * tall * lerp(1.05, 0.72, out) * swell(age, 0.2);
    const pitch = 1.52 - out * between(random, 0.8, 1.3) * wide + lean.by * Math.cos(around - lean.towards);
    const from: Vec3 = [Math.cos(around) * out * 0.045, -0.015, Math.sin(around) * out * 0.045];
    const path = bend(from, 4, length, () => around, (t) => pitch + 0.3 * out * t * t);
    // A branch with all its sprigs moves as one.
    shape.leaf(from, () => {
      tube(shape, path, {
        sides: 3,
        radius: (t) => lerp(0.006, 0.003, t) * lerp(0.5, 1, age),
        color: (t) => mix(WOOD, SHADE, t),
      });
      for (let s = 0; s < SPRIGS; s++) {
        // The first carries the branch on. The others leave it on all sides, from low down, and fill the bush.
        const first = s === 0;
        const t = first ? 1 : lerp(0.05, 0.9, (s - random() * 0.6) / (SPRIGS - 1));
        const step = Math.min(Math.floor(t * 4), 3);
        const at = along(path[step]!, subtract(path[step + 1]!, path[step]!), t * 4 - step);
        const aside = around + (first ? 0 : s * GOLDEN + between(random, -0.5, 0.5));
        const tilt = first ? pitch + 0.35 * out : between(random, 0.7, 1.25);
        const reach = between(random, 0.1, 0.15) * tall * lerp(1.1, 0.88, out);
        addSprig(shape, random, at, aside, tilt, reach * swell(age, 0.35) * lerp(0.75, 1, growth), age, bush);
      }
    });
  }
  return shape.build();
}

function addSprig(
  shape: ShapeBuilder,
  random: () => number,
  start: Vec3,
  heading: number,
  pitch: number,
  length: number,
  age: number,
  { growth, flower, flowering, tint }: Bush,
): void {
  const path = bend(start, 2, length, () => heading, (t) => lerp(pitch, 1.45, t * 0.75));
  const shade = clamp(0.45 + tint + between(random, -0.3, 0.3));
  const own = mix(flower, PALE, random() * 0.25);
  const starts = 1 - flowering * between(random, 0.75, 1.1);
  const size = swell(age, 0.5);
  // Heather flowers from the bottom of each spike to its top, and the very tip stays green.
  const bloomAt = (t: number) =>
    ease(starts - 0.12, starts + 0.08, t) * (1 - ease(0.93, 1.05, t)) * ease(0.56, 0.82, growth - (t - starts) * 0.25) * ease(0.5, 0.9, age);
  const leafAt = (t: number) => mix(mix(SHADE, LEAF, clamp(t * 1.6 + shade - 0.3)), FRESH, clamp(t * 0.8 - 0.35 + shade * 0.4));

  // The stem takes the colour of what grows on it, so that few pieces are enough to look dense.
  tube(shape, path, {
    sides: 3,
    radius: (t) => lerp(0.0045, 0.0008, t * t) * size,
    color: (t) => mix(mix(leafAt(t), SHADE, 0.3), mix(BUD, own, 0.4), bloomAt(Math.min(t, 0.85))),
  });
  const twist = random() * 6;
  for (let i = 0; i < PIECES; i++) {
    const t = 0.06 + (0.9 * i) / (PIECES - 1);
    const step = Math.min(Math.floor(t * 2), 1);
    const forward = unit(subtract(path[step + 1]!, path[step]!));
    const side = sideOf(forward);
    const angle = twist + i * GOLDEN;
    const out = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    const at = along(along(path[step]!, forward, (length / 2) * (t * 2 - step)), out, 0.002 * size);
    const bloom = bloomAt(t);
    const leaf = leafAt(t);
    const narrow = 1 - 0.4 * t ** 3;
    flake(shape, at, along(scale(out, lerp(0.55, 1, bloom)), forward, lerp(1, 0.75, bloom)), out, {
      length: lerp(0.023, 0.0215, bloom) * size * narrow,
      width: lerp(0.005, 0.0095, bloom) * size * narrow,
      widest: lerp(0.45, 0.62, bloom),
      root: mix(mix(leaf, SHADE, 0.5), BUD, bloom),
      edge: mix(leaf, own, bloom),
      tip: mix(mix(leaf, FRESH, 0.3), mix(own, PALE, 0.75), bloom),
      soften: along([0, 0.75, 0], out, 0.6),
    });
  }
}
