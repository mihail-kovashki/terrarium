import type { Random } from "../random";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, rootFlare, stray, thread, type Tree } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Weeping willow",
  group: "trees",
  foot: 0.07,
  rustle: { brushes: 9, spread: 0.4, frequency: 4100, fade: 0.04, level: 0.09 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, WILLOW),
} satisfies Species;

const [CRACK, BARK, PALE, TWIG] = [linear("#3b3128"), linear("#74634f"), linear("#9c8a70"), linear("#9a9150")];
const [SHADE, LEAF, FRESH, SILVER] = [linear("#536a3a"), linear("#849d57"), linear("#b4c17c"), linear("#b3bf94")];

const WILLOW: Tree = {
  mossy: true,
  bare: 0.6,
  rise: 0.95,
  bow: 0.12,
  crooked: 0.04,
  twig: 0.0037,
  thicken: 0.54,
  sides: 10,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.12, 0.34);
    return bend([0, -0.03, 0], 12, between(random, 0.34, 0.42), (t) => heading + t, (t) => Math.PI / 2 - lean * Math.cos(t * 3.6));
  },
  // Only the dome that the curtains hang from.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.34, 0.42);
    const wide = between(random, 0.18, 0.235);
    const count = 27;
    return Array.from({ length: count }, (_, i) => {
      const angle = turn + i * GOLDEN + between(random, -0.2, 0.2);
      const r = Math.sqrt((i + 0.5) / count);
      const [x, z] = [fork[0] * 0.6 + Math.cos(angle) * r * wide, fork[2] * 0.6 + Math.sin(angle) * r * wide];
      const inside = Math.min(1, 0.235 / Math.hypot(x, z));
      return {
        at: [x * inside, fork[1] + 0.03 + high * Math.sqrt(1 - r * r * 0.72) + between(random, -0.045, 0.025), z * inside] as Vec3,
        // How far over the ground its curtain ends.
        size: lerp(0.2, 0.05, r ** 2) + between(random, -0.03, 0.06),
      };
    });
  },
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? rootFlare(t, angle, seed, 0.6) * lerp(0.86, 1.14, noise(seed, Math.cos(angle) * 2.4, t * 7, Math.sin(angle) * 2.4)) : 1,
  bark({ at, angle, thick }, seed) {
    const furrow = noise(seed, Math.cos(angle) * 5, at[1] * 11, Math.sin(angle) * 5);
    const color = mix(CRACK, mix(BARK, PALE, furrow * 1.3 - 0.35), 0.4 + 0.6 * ease(0.25, 0.5, furrow));
    return mix(mix(CRACK, color, 0.4 + 0.6 * ease(-0.02, 0.1, at[1])), TWIG, 0.7 * ease(0.35, 0.1, thick));
  },
  leaves: curtain,
};

const STEPS = 6;

/** Long thin shoots that arch over and then hang straight down, with narrow leaves all along them. */
function curtain(shape: ShapeBuilder, { at, size, age, light, growth, tint }: Bunch, random: Random): void {
  const middle = Math.atan2(at[2], at[0]) + between(random, -0.3, 0.3);
  const reach = Math.hypot(at[0], at[2]);
  const shoots = 5;
  for (let i = 0; i < shoots; i++) {
    const heading = middle + (i - (shoots - 1) / 2) * lerp(1.2, 0.55, clamp(reach / 0.2)) + between(random, -0.25, 0.25);
    const long = (at[1] - clamp(size * between(random, 0.5, 1.7), 0.02, at[1] * 0.8)) * ease(0, 0.7, age) * 1.13;
    const [over, sway, phase] = [between(random, 0.3, 1.1), between(random, 0.03, 0.12), random() * 6];
    const path = bend(at, STEPS, long, (t) => heading + t * 0.6, (t) => lerp(over, -1.5, ease(0, 0.4, t)) + sway * Math.sin(phase + t * 6));
    thread(shape, path, 0.0013 * lerp(0.6, 1, growth), TWIG);
    const bright = clamp(lerp(0.4, 1, light) * between(random, 0.65, 1.15) + tint * 0.1);
    const count = 21;
    for (let leaf = 0; leaf < count; leaf++) {
      const t = (leaf + 0.7) / count;
      const angle = leaf * GOLDEN + between(random, -0.4, 0.4);
      const [splay, own, wide] = [between(random, 0.3, 0.75), between(random, 0.038, 0.056), between(random, 0.008, 0.011)];
      const [step, part] = [Math.floor(t * STEPS), (t * STEPS) % 1];
      const down = unit(subtract(path[step + 1]!, path[step]!));
      const root = along(path[step]!, subtract(path[step + 1]!, path[step]!), part);
      const around: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const way = unit(along(add(down, scale(around, splay)), [0, -1, 0], 0.35));
      const grown = own * lerp(0.6, 1, growth) * lerp(1, 0.65, t) * ease(0, 0.3, age);
      const side = scale(unit(cross(stray(around, 0.8, random), way)), wide * lerp(0.6, 1, growth));
      // The curtain is shaded as one surface that faces outwards.
      const facing = unit([Math.cos(heading) + around[0] * 0.5, 0.75, Math.sin(heading) + around[2] * 0.5]);
      const color = mix(mix(SHADE, LEAF, bright * lerp(1.1, 0.75, t)), leaf % 5 === 0 ? SILVER : FRESH, clamp(bright * 0.35 + t * 0.35));
      // Seen from where people sit, one slim triangle is all there is to a leaf this narrow.
      facet(shape, root, along(along(root, way, grown * 0.4), side, 1), along(root, way, grown), facing, color, color, mix(color, FRESH, 0.4), 0.12);
    }
  }
}
