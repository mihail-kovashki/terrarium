import type { Random } from "../random";
import { along, bend, between, clamp, cross, ease, lerp } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder } from "../shapes/shape";
import { type Bunch, facet, growTree, rootFlare, scatter, shading, stray, type Target, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Baobab",
  group: "trees",
  turns: "evergreen",
  foot: 0.165,
  sways: 0.15,
  rustle: { brushes: 4, spread: 0.24, frequency: 3000, fade: 0.034, level: 0.09 },
  grow: (seed, growth) => growTree(seed, growth, 0, BAOBAB),
} satisfies Species;

const [FOLD, BARK, PALE] = [linear("#6d5854"), linear("#ae958f"), linear("#d3bdb5")];
const [SHADE, LEAF, TIP] = [linear("#42592f"), linear("#76904a"), linear("#a9b56a")];

const BAOBAB: Tree = {
  bare: 1,
  rise: 0.75,
  strict: 1,
  bow: -0.06,
  crooked: 0.07,
  twig: 0.008,
  thicken: 0.66,
  sides: 18,
  carved: true,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.02, 0.14);
    return bend([0, -0.03, 0], 22, between(random, 0.36, 0.5), () => heading, (t) => Math.PI / 2 - lean * Math.cos(t * 3));
  },
  // A few stubby limbs that spread from the shoulders, each with small tufts at its end.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const limbs = 5 + Math.floor(random() * 3);
    const targets: Target[] = [];
    for (let i = 0; i < limbs; i++) {
      const angle = turn + (i / limbs) * Math.PI * 2 + between(random, -0.3, 0.3);
      const reach = between(random, 0.15, 0.25);
      const high = fork[1] + lerp(0.25, 0.13, (reach - 0.15) / 0.1) + between(random, -0.03, 0.04);
      for (const side of [-1, 0, 1]) {
        const [a, r] = [angle + side * between(random, 0.25, 0.45), reach * (side === 0 ? 0.8 : between(random, 1.05, 1.25))];
        targets.push({
          at: [fork[0] + Math.cos(a) * r, high + (side === 0 ? 0 : between(random, -0.01, 0.06)), fork[2] + Math.sin(a) * r],
          size: between(random, 0.03, 0.044),
        });
      }
    }
    targets.push({ at: [fork[0], fork[1] + between(random, 0.24, 0.32), fork[2]], size: 0.045 });
    return targets;
  },
  girth({ t, angle, thick, trunk }, seed) {
    // Past the fork the trunk is only one of the limbs.
    if (!trunk || thick < 0.9) return 1;
    // Swollen like a bottle, with rounded shoulders where the limbs start.
    const belly = 1 + 0.12 * Math.sin(clamp(t / 0.6) * Math.PI) + (noise(seed, 5, 0, 0) - 0.5) * 0.4;
    const fat = lerp(0.95, 1.8 * belly * lerp(1.1, 0.84, t / 0.7), Math.sqrt(1 - clamp((t - 0.3) / 0.6) ** 2.4));
    return fat * rootFlare(t, angle, seed, 0.16) * (1 - 0.09 * fold(seed, angle, t));
  },
  bark({ at, t, angle, thick, trunk }, seed) {
    const patch = noise(seed, Math.cos(angle) * 2, at[1] * 11, Math.sin(angle) * 2);
    const color = mix(BARK, PALE, patch * 1.1 - 0.1 + (trunk ? 0 : 0.15));
    const crease = trunk ? fold(seed, angle, t) * 0.5 : 0.25 * (1 - thick);
    return mix(FOLD, color, lerp(0.45, 1, ease(-0.02, 0.12, at[1])) * (1 - crease));
  },
  leaves,
};

/** Soft folds that run up the trunk, from 0 on a ridge to 1 in a crease. */
const fold = (seed: number, angle: number, t: number): number =>
  ease(0.35, 0.8, noise(seed + 1, Math.cos(angle) * 3.4, t * 2.2, Math.sin(angle) * 3.4));

/** Leaves like small open hands, close together at the ends of the twigs. */
function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  scatter(bunch, 12, 0.75, 0.6, random, ({ at, out, forward, light: lit, open }) => {
    const face = stray([out[0] * 0.8, 1, out[2] * 0.8], 0.4, random);
    const way = turned(forward, face, between(random, -0.6, 0.6));
    const long = between(random, 0.034, 0.048) * open * lerp(0.75, 1, growth);
    const shade = clamp(lit * lerp(0.6, 1, light) * between(random, 0.75, 1.15));
    const base = mix(SHADE, LEAF, shade * 0.7);
    const tip = mix(LEAF, TIP, clamp(shade * (0.5 + tint * 0.3)));
    const normal = shading(out, face);
    for (let finger = -2; finger <= 2; finger++) {
      const ahead = turned(way, face, finger * 0.62);
      const side = cross(face, ahead);
      const reach = long * (1 - Math.abs(finger) * 0.13);
      const middle = along(at, ahead, reach * 0.62);
      const end = along(along(at, ahead, reach), face, -reach * 0.2);
      const [left, right] = [along(middle, side, -reach * 0.17), along(middle, side, reach * 0.17)];
      facet(shape, at, left, right, normal, base, tip, tip);
      facet(shape, left, right, end, normal, tip, tip, tip);
    }
  });
}
