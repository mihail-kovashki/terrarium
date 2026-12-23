import { createRandom, deriveSeed, type Random } from "../random";
import { type Body, cover, heart, lifted, measured } from "../shapes/clipped";
import { along, between, clamp, cross, ease, lerp, tube, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape } from "../shapes/shape";
import { facet } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Clipped box",
  group: "trees",
  turns: "evergreen",
  foot: 0.21,
  sways: 0.05,
  rustle: { brushes: 6, spread: 0.16, frequency: 3200, fade: 0.028, level: 0.1 },
  grow: box,
} satisfies Species;

const [STEM, PALE, INSIDE] = [linear("#5f5042"), linear("#978773"), linear("#24351f")];
const [SHADE, GREEN, FRESH] = [linear("#375229"), linear("#5f8040"), linear("#a3b862")];

/** One clipped piece, with the number of leaves it takes when mature. */
interface Piece extends Body {
  leaves: number;
  /** 0 in a cut or a corner that light does not reach. */
  open(t: number, angle: number): number;
}

function box(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const size = lerp(0.42, 1, growth);
  const tint = between(random, -1, 1);
  const pieces = [ball, cone, spiral, tiers][Math.floor(random() * 4)]!(random, size);
  const top = pieces.at(-1)!.axis(0)[1];

  // It keeps its cut on a slope, and leans as one.
  shape.leaf([0, 0, 0], () => {
    tube(shape, [[0, -0.03, 0], [0, 0.03 * size, 0], [0, top * 0.6, 0], [0, top + 0.05 * size, 0]], {
      sides: 7,
      radius: (t) => size * lerp(0.024, 0.014, ease(0, 0.4, t)),
      color: (t) => mix(STEM, PALE, 0.2 + t * 0.6),
    });
    for (const piece of pieces) {
      // Clippers leave a surface that is even, but never quite smooth.
      const body = measured({
        ...piece,
        radius: (t, angle) => piece.radius(t, angle) * lerp(0.96, 1.05, noise(seed, Math.cos(angle) * 2.2, t * 4, Math.sin(angle) * 2.2)),
      });
      heart(shape, body, 0.95, ({ t, angle }) => mix(INSIDE, SHADE, piece.open(t, angle) * 0.9));
      cover(body, piece.leaves, random, (place) => {
        const { at, out, t, angle } = place;
        const way = lifted(place, random() * Math.PI * 2, between(random, 0.05, 0.6));
        const side = unit(cross(out, way));
        const long = between(random, 0.024, 0.035) * lerp(0.55, 1, growth);
        const half = long * between(random, 0.26, 0.34);
        // New shoots come in patches, and most of them at the top.
        const patch = noise(seed + 1, at[0] * 14 / size, at[1] * 14 / size, at[2] * 14 / size);
        const shade = clamp(0.35 + out[1] * 0.3 + between(random, -0.25, 0.25)) * lerp(0.25, 1, piece.open(t, angle));
        const fresh = clamp((patch - 0.35) * 0.9 + out[1] * 0.25 + tint * 0.12) * shade * 1.2;
        const color = mix(mix(SHADE, GREEN, shade * 1.3), FRESH, fresh);
        const root = along(at, out, -0.004 * size);
        const middle = along(root, way, long * 0.5);
        const end = along(root, way, long);
        const normal = along(out, [0, 1, 0], 0.3);
        for (const hand of [-1, 1]) {
          facet(shape, root, along(middle, side, hand * half), end, along(normal, side, hand * 0.5), mix(color, INSIDE, 0.4), color, mix(color, FRESH, 0.15));
        }
      });
    }
  });
  return shape.build();
}

/** A ball around this height. */
function round(radius: number, middle: number, leaves: number): Piece {
  // Even steps around the curve, so that the top is as round as the sides.
  const turn = (t: number) => t * Math.PI;
  return {
    axis: (t) => [0, middle - Math.cos(turn(t)) * radius * 0.96, 0],
    radius: (t) => radius * Math.sin(turn(t)),
    rings: 12,
    sides: 16,
    leaves,
    open: (t) => 0.35 + 0.65 * ease(0.05, 0.6, t),
  };
}

function ball(random: Random, size: number): Piece[] {
  const radius = between(random, 0.18, 0.225) * size;
  return [round(radius, radius * 0.86, 1900)];
}

function tiers(random: Random, size: number): Piece[] {
  const low = between(random, 0.155, 0.185) * size;
  const high = low * between(random, 0.62, 0.74);
  const [from, gap] = [between(random, 0.1, 0.16) * size, between(random, 0.07, 0.11) * size];
  return [round(low, from + low, 1200), round(high, from + low * 2 + gap + high, 650)];
}

function cone(random: Random, size: number): Piece[] {
  const [wide, high] = [between(random, 0.17, 0.21) * size, between(random, 0.55, 0.72) * size];
  return [{
    axis: (t) => [0, lerp(0.015 * size, high, t), 0],
    radius: (t) => taper(wide, t),
    rings: 14,
    sides: 16,
    leaves: 1800,
    open: (t) => 0.4 + 0.6 * ease(0, 0.25, t),
  }];
}

/** Straight sides, with a rounded foot and tip. */
const taper = (wide: number, t: number): number => wide * (1 - t) ** 0.92 * ease(-0.1, 0.02, t) * Math.min(1, (1 - t) * 40);

/** A cone with a groove cut around it, from the foot to the tip. */
function spiral(random: Random, size: number): Piece[] {
  const [wide, high] = [between(random, 0.18, 0.21) * size, between(random, 0.68, 0.8) * size];
  const turns = between(random, 3, 3.8);
  const hand = random() < 0.5 ? -1 : 1;
  // 0 in the middle of the groove and 1 on the round of the coil. Coils get lower as they climb.
  const coil = (t: number, angle: number) => {
    const phase = (turns * (1 - (1 - t) ** 1.35) + (hand * angle) / (Math.PI * 2)) % 1;
    return Math.abs(Math.sin((phase + 1) * Math.PI)) ** 0.6;
  };
  return [{
    axis: (t) => [0, lerp(0.02 * size, high, t), 0],
    radius: (t, angle) => taper(wide, t) * lerp(0.34, 1.08, coil(t, angle)) + 0.004 * size * (1 - t),
    rings: 44,
    sides: 16,
    leaves: 1950,
    open: (t, angle) => ease(0.3, 0.95, coil(t, angle)),
  }];
}
