import type { Random } from "../random";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale, subtract, tube } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, scatter, shading, stray, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Mangrove",
  group: "trees",
  turns: "evergreen",
  foot: 0.26,
  rustle: { brushes: 6, spread: 0.28, frequency: 2900, fade: 0.036, level: 0.1 },
  grow: (seed, growth) => growTree(seed, growth, 0, { ...MANGROVE, extras: (shape, path, radius, random) => props(shape, path, radius, random, growth) }),
} satisfies Species;

const [WET, BARK, PALE] = [linear("#4a3b31"), linear("#847262"), linear("#b8a894")];
const [SHADE, LEAF, SHINE, YOUNG] = [linear("#2d4a2c"), linear("#4f7a3e"), linear("#8fae62"), linear("#bcc46f")];

const MANGROVE: Tree = {
  bare: 0.55,
  rise: 0.7,
  bow: 0.03,
  crooked: 0.06,
  twig: 0.0042,
  thicken: 0.5,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.1, 0.3);
    return bend([0, -0.03, 0], 14, between(random, 0.5, 0.6), (t) => heading + t * 2, (t) => Math.PI / 2 - lean * Math.sin(t * 4));
  },
  // A low, dense dome, well above the roots.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.2, 0.28);
    const wide = between(random, 0.23, 0.28);
    const count = 27;
    return Array.from({ length: count }, (_, i) => {
      const angle = turn + i * GOLDEN;
      const r = Math.sqrt((i + 0.5) / count);
      const inner = i % 4 === 0 ? 0.6 : 1;
      return {
        at: [
          fork[0] * 0.6 + Math.cos(angle) * r * wide * inner,
          fork[1] - 0.01 + high * Math.sqrt(1 - r * r * 0.95) * inner + between(random, -0.03, 0.03),
          fork[2] * 0.6 + Math.sin(angle) * r * wide * inner,
        ] as Vec3,
        size: between(random, 0.06, 0.08),
      };
    });
  },
  // It stands on its roots, so below them the trunk is only one root more.
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? lerp(0.35, 1.15, ease(0.08, 0.42, t)) * lerp(0.92, 1.08, noise(seed, Math.cos(angle) * 2, t * 12, Math.sin(angle) * 2)) : 1,
  bark: ({ at, angle }, seed) => rootColor(at[1], noise(seed, Math.cos(angle) * 3, at[1] * 26, Math.sin(angle) * 3)),
  leaves,
};

/** Dark and wet up to where the tide reaches, and pale above. */
const rootColor = (height: number, grain: number): Vec3 =>
  mix(WET, mix(BARK, PALE, grain * 1.2 - 0.25), 0.15 + 0.85 * ease(0.01, 0.13, height + (grain - 0.5) * 0.05));

/** Roots that leave the trunk well above the ground, arch outwards and come down on every side. New ones grow down from the trunk. */
function props(shape: ShapeBuilder, path: readonly Vec3[], radius: readonly number[], random: Random, growth: number): void {
  const size = lerp(0.4, 1, growth);
  const turn = random() * Math.PI * 2;
  const count = 11 + Math.floor(random() * 4);
  for (let i = 0; i < count; i++) {
    // The lowest come first and stay close, and later ones start higher and stride further.
    const rank = i / (count - 1);
    const born = lerp(-0.5, 0.3, rank);
    const angle = turn + i * GOLDEN + between(random, -0.3, 0.3);
    const step = (lerp(0.2, 0.46, rank) + between(random, -0.03, 0.03)) * (path.length - 4);
    const reach = lerp(0.12, 0.215, rank) * between(random, 0.8, 1.12) * size;
    const thick = between(random, 0.0062, 0.0105) * size;
    const [sway, forks, forkAt, aside] = [between(random, -0.35, 0.35), random() < 0.6, between(random, 0.35, 0.55), random() < 0.5 ? -1 : 1];
    const low = Math.floor(step);
    const start = along(path[low]!, subtract(path[low + 1]!, path[low]!), step - low);
    const arch = root(shape, start, angle, reach, sway, Math.min(thick, radius[low]!), ease(born, born + 0.45, growth), i);
    if (!forks) continue;
    // Many split on the way down, and the second leg lands beside the first.
    const from = arch(forkAt);
    root(shape, from, angle + aside * between(random, 0.5, 0.9), reach * 0.34, -sway, thick * 0.72, ease(born + 0.25, born + 0.7, growth), i + 50);
  }
}

/** One arched root, as far down as it has grown. Gives back where it is, from its start at 0 to the ground at 1. */
function root(shape: ShapeBuilder, start: Vec3, angle: number, reach: number, sway: number, thick: number, grown: number, seed: number): (t: number) => Vec3 {
  const [out, side]: [Vec3, Vec3] = [[Math.cos(angle), 0, Math.sin(angle)], [-Math.sin(angle), 0, Math.cos(angle)]];
  const at = (t: number): Vec3 => {
    // Nearly level at first, and steeper all the way to the ground.
    const away = reach * Math.sin(t * Math.PI * 0.5) ** 0.9;
    const wander = reach * (Math.sin(t * 3) * sway + (noise(seed, t * 4, 0, 1) - 0.5) * 0.3 * t);
    const height = lerp(start[1], -0.035, t ** 1.9) + Math.sin(t * Math.PI) * 0.1 * reach;
    return add([start[0], height, start[2]], add(scale(out, away), scale(side, wander)));
  };
  if (grown <= 0) return at;
  const points = Array.from({ length: 9 }, (_, s) => at((s / 8) * grown));
  tube(shape, points, {
    sides: 5,
    // A tip that hangs free is pointed, and one that has landed stands firm.
    radius: (t) => thick * lerp(0.4, 1, grown) * lerp(1.3, 0.8, t) * (1 - (1 - ease(0.9, 1, grown)) * t ** 3),
    color: (t, s) => rootColor(points[s]![1], noise(seed, t * 9, 0, 0)),
  });
  return at;
}

/** Thick oval leaves in whorls at the ends of the twigs, with pale young ones in the middle. */
function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  scatter(bunch, 19, 0.75, 0.7, random, ({ at, out, forward, light: lit, open, index }) => {
    const face = stray([out[0] * 0.8, 1, out[2] * 0.8], 0.5, random);
    const way = turned(forward, face, between(random, -0.7, 0.7));
    const side = cross(face, way);
    const long = between(random, 0.044, 0.062) * open * lerp(0.7, 1, growth);
    const wide = long * between(random, 0.2, 0.25);
    const shade = clamp(lit * lerp(0.5, 1, light) * between(random, 0.7, 1.15));
    const color = mix(mix(SHADE, LEAF, shade), YOUNG, index < 2 ? 0.55 : clamp(tint * 0.12));
    const shine = mix(color, SHINE, shade * 0.55);
    const normal = shading(out, face);
    const [low, high] = [along(at, way, long * 0.28), along(at, way, long * 0.74)];
    const end = along(along(at, way, long), face, -long * 0.12);
    // One half catches the light more than the other, as on a leaf with a waxy skin.
    for (const hand of [-1, 1]) {
      const tone = hand < 0 ? color : shine;
      const facing = along(normal, side, -hand * 0.35);
      const [near, far] = [along(along(low, side, hand * wide), face, wide * 0.3), along(along(high, side, hand * wide * 0.85), face, wide * 0.25)];
      facet(shape, at, near, far, facing, mix(tone, SHADE, 0.35), tone, tone);
      facet(shape, at, far, end, facing, mix(tone, SHADE, 0.35), tone, tone);
    }
  });
}
