import { createRandom, deriveSeed } from "../random";
import { flesh, rosette } from "../shapes/flesh";
import { between, ease, GOLDEN, lerp } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Succulent",
  group: "dry",
  foot: 0.17,
  rustle: { brushes: 3, spread: 0.12, frequency: 1500, fade: 0.03, level: 0.1 },
  grow: echeveria,
} satisfies Species;

const DEEP = linear("#4a6b66");
/** From plant to plant, leaves run from a fresher green to a lilac grey. */
const LEAVES = [linear("#86ab8c"), linear("#82a7a1"), linear("#9aa3ad")] as const;
const DUSTY = linear("#b0cac6");
const HEART = linear("#a9c39c");
const PINK = linear("#cf8a8c");

/** Closer together towards the tip, where the leaf rounds off and turns pink. */
const ALONG = [0, 0.32, 0.6, 0.8, 0.92, 1];
const ROUND = [0, 0.9, Math.PI / 2, Math.PI - 0.9, Math.PI, Math.PI * 1.5];
/** Around an offset's leaf, which is too small to need more. */
const PLAIN = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];

/** An old one has a second ring of offsets around the first. */
function echeveria(seed: number, growth: number, elder: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const hue = random() * 2;
  const look: Look = {
    leaf: mix(mix(LEAVES[0], LEAVES[1], hue), LEAVES[2], hue - 1),
    pink: between(random, 0.55, 1),
    tint: between(random, -0.2, 0.25),
    plump: between(random, 0.32, 0.42),
    open: between(random, -0.1, 0.12),
  };
  const mature = Math.round(between(random, 36, 44));
  const size = between(random, 0.19, 0.225);
  const grown = lerp(0.34, 1, growth);
  const reach = size * lerp(0.8, 1, growth);
  addRosette(shape, deriveSeed(seed, 1), [0, 0, 0], [0, 1, 0], mature, grown, reach, look, ROUND);

  // Offsets come up around the foot, one after another, and lean away from their parent.
  const offsets = 3 + Math.floor(random() * 3);
  const turn = random() * Math.PI * 2;
  for (let i = 0; i < offsets + (elder > 0 ? LATE_OFFSETS : 0); i++) {
    const own = createRandom(deriveSeed(seed, i + 10));
    const born = 0.12 + i * 0.12;
    const around = turn + i * GOLDEN + between(own, -0.2, 0.2);
    const full = between(own, 0.085, 0.125);
    const late = i - offsets;
    const age = late < 0 ? ease(born - 0.1, born + 0.75, growth) : ease(late * 0.1, late * 0.1 + 0.5, elder);
    if (age <= 0) continue;
    // It starts under the outer leaves, and is pushed out as the parent widens.
    const out = reach * grown ** 0.75 * 0.9 + full * age * (late < 0 ? 0.5 : 1.15);
    const [c, s] = [Math.cos(around), Math.sin(around)];
    addRosette(shape, deriveSeed(seed, i + 30), [c * out, 0, s * out], [c * 0.45, 1, s * 0.45], 17, lerp(0.4, 1, age), full * age, look, PLAIN);
  }
  return shape.build();
}

const LATE_OFFSETS = 5;

interface Look {
  leaf: Vec3;
  /** How far the pink spreads from the tips. */
  pink: number;
  /** Above 0 is dustier, below 0 is greener. */
  tint: number;
  plump: number;
  open: number;
}

function addRosette(
  shape: ShapeBuilder,
  seed: number,
  at: Vec3,
  up: Vec3,
  mature: number,
  grown: number,
  size: number,
  look: Look,
  corners: readonly number[],
): void {
  // It is stiff, so on a slope it tilts as one.
  shape.leaf(at, () =>
    rosette(seed, {
      at,
      up,
      mature,
      leaves: mature * grown,
      ts: ALONG,
      length: (age) => size * lerp(0.12, 1, age ** 0.75),
      // The heart is closed like a bud. Outer leaves lie low and curl up at the end.
      pitch: (age, t, out) => lerp(1.5, 0.1 + look.open, lerp(age, out, 0.55) ** 0.62) + (t - 0.4) * 0.6 * age,
      stem: (age) => [size * 0.13 * age, size * lerp(0.26, 0.05, age)],
      leaf: ({ path, side, age, length, random }) => {
        const wide = length * lerp(0.36, 0.29, age) * between(random, 0.93, 1.07);
        const thick = wide * look.plump;
        const tint = look.tint + between(random, -0.15, 0.15);
        const body = mix(mix(look.leaf, DUSTY, 0.35 + tint), HEART, 0.7 * (1 - age) ** 2);
        const blush = look.pink * between(random, 0.75, 1.1);
        flesh(shape, path, ALONG, side, {
          corners,
          width: (t) => wide * WIDTH[ALONG.indexOf(t)]!,
          over: (t) => thick * 0.55 * (1 - t ** 3),
          under: (t) => thick * 1.5 * (1 - t ** 4) + 0.001,
          cup: 0.22,
          soften: [0, 0.35, 0],
          color: (t, across, top) => {
            const shaded = mix(DEEP, body, ease(0, 0.6, t) * (top ? 1 : 0.75));
            const edge = Math.abs(across) > 0.9 ? 0.3 : 0;
            return mix(shaded, PINK, blush * Math.min(ease(0.72, 1, t) * 0.9 + edge * ease(0.4, 0.9, t), 1));
          },
        });
      },
    }),
  );
}

/** A narrow foot, widest near the end, and then a short point. */
const WIDTH = [0.45, 0.68, 0.97, 0.95, 0.52, 0];
