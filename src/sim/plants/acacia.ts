import type { Random } from "../random";
import { along, bend, between, clamp, cross, ease, GOLDEN, lerp } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, rootFlare, scatter, shading, stray, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Umbrella acacia",
  group: "trees",
  turns: "evergreen",
  foot: 0.055,
  rustle: { brushes: 6, spread: 0.28, frequency: 4400, fade: 0.028, level: 0.09 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, ACACIA),
} satisfies Species;

const [CRACK, BARK, PALE] = [linear("#40352c"), linear("#7b6a58"), linear("#a39480")];
const [SHADE, LEAF, TIP] = [linear("#3d4a2c"), linear("#717e4e"), linear("#a6a86c")];

const ACACIA: Tree = {
  bare: 0.6,
  rise: 0.8,
  strict: 3.2,
  bow: 0,
  crooked: 0.03,
  twig: 0.0042,
  thicken: 0.5,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.12, 0.36);
    return bend([0, -0.03, 0], 11, between(random, 0.36, 0.46), (t) => heading + t, (t) => Math.PI / 2 - lean * Math.cos(t * 3.6));
  },
  // One flat table, and in most trees a smaller shelf below it on one side.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.68, 0.76);
    const long = between(random, 1.02, 1.12);
    const shelf = Math.floor(between(random, 3, 7));
    const targets = Array.from({ length: 33 }, (_, i) => {
      const r = 0.252 * Math.sqrt((i + 0.4) / 33);
      const angle = i * GOLDEN;
      const [x, z] = [Math.cos(angle) * r * long, (Math.sin(angle) * r) / long];
      return {
        at: [
          fork[0] * 0.55 + x * Math.cos(turn) - z * Math.sin(turn),
          high - (r / 0.252) ** 2 * 0.045 + between(random, -0.012, 0.012),
          fork[2] * 0.55 + x * Math.sin(turn) + z * Math.cos(turn),
        ] as Vec3,
        size: between(random, 0.075, 0.095),
      };
    });
    for (let i = 0; i < shelf; i++) {
      const angle = turn + (i - shelf / 2) * 0.33;
      const r = between(random, 0.18, 0.25);
      targets.push({ at: [Math.cos(angle) * r, high - 0.13 + between(random, -0.012, 0.012), Math.sin(angle) * r], size: 0.08 });
    }
    return targets;
  },
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? rootFlare(t, angle, seed, 0.6) * lerp(0.9, 1.1, noise(seed, Math.cos(angle) * 2, t * 9, Math.sin(angle) * 2)) : 1,
  bark({ at, angle, thick }, seed) {
    const furrow = noise(seed, Math.cos(angle) * 5, at[1] * 14, Math.sin(angle) * 5);
    return mix(CRACK, mix(BARK, PALE, furrow * 1.2 - 0.3), (0.3 + 0.7 * ease(-0.02, 0.1, at[1])) * lerp(0.7, 1, thick) * lerp(0.55, 1, ease(0.25, 0.5, furrow)));
  },
  leaves,
};

/** Feathery leaves, nearly level, each with pairs of tiny leaflets. */
function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  scatter(bunch, 12, 0.4, 0.6, random, ({ at, out, forward, light: lit, open }) => {
    const face = stray([out[0] * 0.5, 1, out[2] * 0.5], 0.35, random);
    const way = turned(forward, face, between(random, -1.1, 1.1));
    const side = cross(face, way);
    const long = between(random, 0.05, 0.068) * open * lerp(0.7, 1, growth);
    const shade = clamp(lit * lerp(0.6, 1, light) * between(random, 0.75, 1.15));
    const base = mix(SHADE, LEAF, shade * 0.8);
    const tip = mix(LEAF, TIP, clamp(shade * (0.6 + tint * 0.35)));
    const normal = shading(out, face);
    for (let pair = 0; pair < 4; pair++) {
      const t = 0.12 + pair * 0.22;
      const from = along(along(at, way, long * t), face, -long * 0.25 * t * t);
      const reach = long * [0.34, 0.42, 0.38, 0.28][pair]!;
      for (const hand of [-1, 1]) {
        const end = along(along(from, side, hand * reach), way, long * 0.16);
        facet(shape, from, along(from, way, long * 0.21), end, normal, base, base, tip);
      }
    }
  });
}
