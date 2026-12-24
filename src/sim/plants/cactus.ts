import { createRandom, deriveSeed } from "../random";
import { between, ease, lerp } from "../shapes/kit";
import { cactusFlower, ribbed } from "../shapes/ribbed";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Barrel cactus",
  group: "dry",
  foot: 0.17,
  rustle: { brushes: 2, spread: 0.08, frequency: 1900, fade: 0.02, level: 0.09 },
  grow: barrel,
} satisfies Species;

const VALLEY = linear("#3f5640");
const CREST = linear("#83996a");
const BLUER = linear("#809a86");
const WOOL = linear("#c9c394");
const STRAW = linear("#e6d6a2");
const RUST = linear("#c98f5c");
const PALE = linear("#f1e2b2");
const FLOWERS = [["#dcae55", "#ecd488"], ["#cf7458", "#e5a585"], ["#c9798a", "#e2b0b4"]].map((pair) => pair.map(linear));

/** An old one is a tall barrel with a corky foot and a full ring of flowers. */
function barrel(seed: number, growth: number, elder: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const radius = between(random, 0.155, 0.21) * lerp(0.36, 1, growth) * lerp(1, 1.08, elder);
  // It starts as a ball and slowly grows into a barrel.
  const tall = radius * lerp(1.65, between(random, 1.7, 2.6), growth) * lerp(1, 1.3, elder);
  const lean: Vec3 = [between(random, -0.06, 0.06), 1, between(random, -0.06, 0.06)];
  const hue = random();
  const spineColor = mix(STRAW, RUST, random() ** 2 * 0.8);
  const petals = FLOWERS[Math.floor(random() * FLOWERS.length)]!;
  const ribs = 14 + Math.floor(random() * 4);

  // Round below and on top, with a slight dip in the crown where it grows.
  const spine = Array.from({ length: ROWS + 1 }, (_, i) => {
    const t = i / ROWS;
    const angle = lerp(-0.95, Math.PI / 2, t);
    const high = tall * (0.45 + 0.55 * Math.sin(angle)) - tall * 0.035 * ease(0.86, 1, t);
    return [[lean[0] * high, high, lean[2] * high], i === ROWS ? 0 : radius * Math.cos(angle) ** 0.8] as const;
  });
  // It is stiff, so on a slope it tilts as one.
  shape.leaf([0, 0, 0], () => {
    ribbed(shape, deriveSeed(seed, 1), {
      spine,
      ribs,
      corners: 4,
      depth: 0.2,
      valley: VALLEY,
      crest: mix(CREST, BLUER, hue),
      young: WOOL,
      fresh: radius * 0.5,
      ...(elder > 0 && { cork: tall * 0.42 * elder }),
      spines: { apart: 0.036, each: 6, length: 0.046, width: 0.0017, color: spineColor, newest: PALE },
    });

    const flowers = 4 + Math.floor(random() * 5);
    const turn = random() * Math.PI * 2;
    // The late ones stand in a second ring, outside the first.
    for (let i = 0; i < flowers + (elder > 0 ? LATE_FLOWERS : 0); i++) {
      const own = createRandom(deriveSeed(seed, i + 10));
      const born = 0.6 + own() * 0.2;
      const late = i >= flowers;
      const age = late ? ease(born - 0.5, born, elder) : ease(born, born + 0.2, growth);
      if (age <= 0) continue;
      const around = turn + ((i + between(own, -0.2, 0.2)) / (late ? LATE_FLOWERS : flowers)) * Math.PI * 2;
      const [c, s] = [Math.cos(around), Math.sin(around)];
      const wide = radius * (late ? 0.56 : 0.36);
      const [x, z] = [wide * c, wide * s];
      const y = tall * (late ? 0.9 : 0.955);
      cactusFlower(shape, own, [x + lean[0] * y, y, z + lean[2] * y], [c * 0.45, 1, s * 0.45], {
        petals: 12,
        size: between(own, 0.044, 0.054) * age,
        open: ease(0.4, 1, age) * between(own, 0.6, 1),
        inner: petals[0]!,
        outer: petals[1]!,
        heart: STRAW,
      });
    }
  });
  return shape.build();
}

const ROWS = 13;
const LATE_FLOWERS = 8;
