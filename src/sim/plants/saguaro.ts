import { createRandom, deriveSeed, type Random } from "../random";
import { along, between, ease, GOLDEN, lerp } from "../shapes/kit";
import { cactusFlower, column, ribbed, type Ribbed } from "../shapes/ribbed";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Column cactus",
  group: "dry",
  foot: 0.08,
  rustle: { brushes: 2, spread: 0.1, frequency: 1700, fade: 0.025, level: 0.09 },
  grow: saguaro,
} satisfies Species;

const VALLEY = linear("#52684f");
const CREST = linear("#97aa7c");
const GREYER = linear("#9caa92");
const YOUNG = linear("#b2bf88");
const STRAW = linear("#d9cba4");
const PALE = linear("#efe4bf");
const CREAM = linear("#f3ecd6");
const WHITE = linear("#faf6ea");
const POLLEN = linear("#e2c46c");

/** An old one is taller, corky at its foot, and has one more arm. */
function saguaro(seed: number, growth: number, elder: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const full = between(random, 0.68, 0.86);
  const thick = between(random, 0.052, 0.064);
  const height = full * lerp(0.24, 1, growth) * lerp(1, 1.2, elder);
  const radius = thick * lerp(0.62, 1, growth) * lerp(1, 1.2, elder);
  const lean: Vec3 = [between(random, -0.05, 0.05), 1, between(random, -0.05, 0.05)];
  const crest = mix(CREST, GREYER, random());
  const look: Omit<Ribbed, "spine" | "ribs"> = {
    corners: 3,
    depth: 0.2,
    valley: VALLEY,
    crest,
    young: YOUNG,
    fresh: 0.07,
    ...(elder > 0 && { cork: 0.24 * elder }),
    spines: { apart: 0.041, each: 3, length: 0.024, width: 0.0013, color: STRAW, newest: PALE },
  };
  const arms = 1 + Math.floor(random() * 3);
  const turn = random() * Math.PI * 2;
  const trunk = (d: number) => along([0, -0.03, 0], lean, d);
  const tips: { at: Vec3; size: number }[] = [];

  // It is stiff, so on a slope it tilts as one.
  shape.leaf([0, 0, 0], () => {
    ribbed(shape, deriveSeed(seed, 1), {
      ...look,
      ribs: 12,
      // A little slimmer at the ground, and fullest above the middle.
      spine: column(trunk, height + 0.03, (d) => radius * lerp(0.84, 1, ease(0, 0.5, d / height)), 10),
    });
    tips.push({ at: trunk(height + 0.03), size: radius });

    for (let i = 0; i < arms + (elder > 0 ? 1 : 0); i++) {
      const own = createRandom(deriveSeed(seed, i + 10));
      const from = full * between(own, 0.34, 0.5);
      // An arm comes out of a trunk that is already well above it.
      const born = 0.3 + i * 0.1 + own() * 0.06;
      const late = i === arms;
      const age = late ? 0.7 * ease(0.1, 1, elder) : ease(born, born + 0.85, growth);
      const longest = Math.min(full * between(own, 0.5, 0.82), full * 1.02 - from + REACH);
      const heading = turn + i * GOLDEN + between(own, -0.3, 0.3);
      const arm = thick * between(own, 0.64, 0.76) * ease(0, 0.35, age) * lerp(1, 1.18, elder);
      const length = longest * age * lerp(1, 1.22, elder);
      if (length < 0.004) continue;
      const path = elbow(trunk(from), heading, thick * 0.6, own);
      ribbed(shape, deriveSeed(seed, i + 20), { ...look, ribs: 8, spine: column(path, length, () => arm, 10, 1.4) });
      tips.push({ at: path(length), size: arm });
    }

    tips.forEach(({ at, size }, tip) => addFlowers(shape, createRandom(deriveSeed(seed, tip + 30)), at, size, growth, elder));
  });
  return shape.build();
}

/** About how far an arm goes sideways before it is upright. */
const REACH = 0.12;

/** Out of the trunk, round a tight bend, and then straight up. */
function elbow(from: Vec3, heading: number, start: number, random: Random): (distance: number) => Vec3 {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const out = start + between(random, 0.025, 0.045);
  const bend = between(random, 0.045, 0.06);
  const tilt = between(random, 0, 0.09);
  return (d) => {
    const turned = Math.min(Math.max(d - out, 0) / bend, Math.PI / 2);
    const up = Math.max(d - out - (bend * Math.PI) / 2, 0);
    const side = Math.min(d, out) + bend * Math.sin(turned) + up * tilt;
    return [from[0] + c * side, from[1] + bend * (1 - Math.cos(turned)) + up, from[2] + s * side];
  };
}

/** A few waxy white flowers around the crown of each stem. */
function addFlowers(shape: ShapeBuilder, random: Random, top: Vec3, radius: number, growth: number, elder: number): void {
  const usual = 2 + Math.floor(random() * 3);
  const count = usual + (elder > 0 ? 3 : 0);
  const turn = random() * Math.PI * 2;
  for (let i = 0; i < count; i++) {
    const born = 0.62 + random() * 0.2;
    const age = i < usual ? ease(born, born + 0.18, growth) : ease(born - 0.3, born + 0.1, elder);
    const size = between(random, 0.03, 0.037);
    const wide = between(random, 0.7, 1);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN;
    const [c, s] = [Math.cos(around), Math.sin(around)];
    const at: Vec3 = [top[0] + c * radius * 0.5, top[1] - radius * 0.38, top[2] + s * radius * 0.5];
    cactusFlower(shape, random, at, [c * 0.7, 1, s * 0.7], {
      petals: 10,
      size: size * age,
      open: ease(0.4, 1, age) * wide,
      inner: CREAM,
      outer: WHITE,
      heart: POLLEN,
    });
  }
}
