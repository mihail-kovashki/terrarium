import { along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, rootFlare, scatter, shading, stray, type Tree, turned } from "../shapes/tree";
import type { Random } from "../random";
import type { Species } from "../species";

export default {
  label: "Japanese maple",
  group: "trees",
  turns: "crimson",
  foot: 0.06,
  rustle: { brushes: 7, spread: 0.3, frequency: 3400, fade: 0.035, level: 0.1 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, MAPLE),
} satisfies Species;

const [ROOT, BARK, TWIG] = [linear("#4a4038"), linear("#85786a"), linear("#6d4a3f")];
const [DARK, RED, ORANGE, AMBER] = [linear("#541a1c"), linear("#96332b"), linear("#bb5834"), linear("#d08e55")];

const MAPLE: Tree = {
  mossy: true,
  bare: 0.55,
  rise: 0.85,
  bow: 0.06,
  crooked: 0.04,
  twig: 0.0044,
  thicken: 0.52,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.1, 0.35);
    return bend([0, -0.03, 0], 9, between(random, 0.27, 0.36), (t) => heading + t, (t) => Math.PI / 2 - lean * Math.cos(t * 3.4));
  },
  // Loose, level layers with air between them, each a little off the one below.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.8, 0.9);
    const targets = [];
    for (const [layer, count] of [9, 11, 8, 4].entries()) {
      const t = [0, 0.36, 0.69, 0.94][layer]!;
      const wide = [0.262, 0.256, 0.19, 0.085][layer]!;
      const shift = turn + layer * 2.2;
      for (let i = 0; i < count; i++) {
        const angle = turn + layer + i * GOLDEN;
        // The lowest layer is a ring, because nothing grows in the shade of the others.
        const r = wide * Math.sqrt(lerp(layer === 0 ? 0.45 : 0.06, 1, (i + 0.5) / count));
        const size = between(random, 0.085, 0.115);
        const [x, z] = [
          fork[0] * 0.5 + Math.cos(shift) * 0.04 + Math.cos(angle) * r,
          fork[2] * 0.5 + Math.sin(shift) * 0.04 + Math.sin(angle) * r,
        ];
        const inside = Math.min(1, (0.35 - size) / Math.hypot(x, z));
        const y = lerp(0.46, high, t) - (r / wide) * 0.05 + between(random, -0.025, 0.025);
        targets.push({ at: [x * inside, y, z * inside] as Vec3, size });
      }
    }
    return targets;
  },
  girth: ({ t, angle, trunk }, seed) => (trunk ? rootFlare(t, angle, seed, 0.8) : 1),
  bark({ at, angle, thick }, seed) {
    const streak = noise(seed, Math.cos(angle) * 3, at[1] * 9, Math.sin(angle) * 3);
    return mix(TWIG, mix(ROOT, BARK, 0.25 + streak * 0.5 + ease(-0.02, 0.12, at[1]) * 0.35), ease(0.1, 0.4, thick));
  },
  leaves,
};

function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  // Some trees are nearly orange, and others deep red.
  const warm = 0.42 + tint * 0.36;
  scatter(bunch, 21, 0.3, 0.8, random, ({ at, out, forward, light: lit, open }) => {
    const face = stray([out[0] * 0.6, 1, out[2] * 0.6], 0.45, random);
    const size = between(random, 0.034, 0.05) * open * lerp(0.7, 1, growth);
    const shade = lit * lerp(0.55, 1, light);
    const own = clamp(warm + between(random, -0.25, 0.25) + (shade - 0.5) * 0.5);
    const color = mix(mix(DARK, RED, ease(0.1, 0.6, shade)), ORANGE, own * ease(0.2, 0.9, shade));
    star(shape, at, turned(forward, face, between(random, -0.9, 0.9)), face, out, size, color, mix(color, AMBER, own * shade * 0.6));
  });
}

/** How long each of the five fingers is, and where it points. */
const FINGERS = [[0, 1], [0.72, 0.88], [-0.72, 0.88], [1.55, 0.58], [-1.55, 0.58]] as const;

function star(shape: ShapeBuilder, at: Vec3, forward: Vec3, face: Vec3, out: Vec3, size: number, base: Vec3, tip: Vec3): void {
  const normal = shading(out, face);
  const heart = along(at, forward, size * 0.25);
  for (const [angle, long] of FINGERS) {
    const way = turned(forward, face, angle);
    const side = scale(cross(face, way), size * 0.17);
    const from = along(heart, way, size * 0.1);
    // The tips hang a little.
    const end = along(along(heart, way, size * long), face, -size * 0.18);
    facet(shape, along(from, side, -1), along(from, side, 1), end, normal, base, base, tip);
  }
}
