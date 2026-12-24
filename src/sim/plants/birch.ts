import { createRandom, deriveSeed, type Random } from "../random";
import { along, bend, between, clamp, cross, ease, GOLDEN, lerp, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, growTree, leaflet, stray, thread, type Tree } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Silver birch",
  group: "trees",
  foot: 0.05,
  rustle: { brushes: 8, spread: 0.32, frequency: 3900, fade: 0.03, level: 0.1 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, BIRCH),
} satisfies Species;

const [WHITE, CREAM, MARK, TWIG] = [linear("#e6e2d8"), linear("#cbbfae"), linear("#2f2b28"), linear("#6b4c40")];
const [SHADE, LEAF, FRESH, GOLD] = [linear("#4d6a37"), linear("#7d9853"), linear("#b3bf76"), linear("#c9b75e")];

const BIRCH: Tree = {
  mossy: true,
  bare: 0.3,
  rise: 0.95,
  bow: 0.02,
  crooked: 0.035,
  twig: 0.0042,
  thicken: 0.52,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.04, 0.16);
    return bend([0, -0.03, 0], 14, between(random, 0.86, 0.96), (t) => heading + t * 2, (t) => Math.PI / 2 - lean * Math.cos(t * 4));
  },
  // Slim and open: widest a third of the way up, and drawn out to a point.
  crown(random, trunk) {
    const count = 27;
    const turn = random() * Math.PI * 2;
    return Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      const from = trunk[Math.round(lerp(0.46, 1, t) * (trunk.length - 1))]!;
      const angle = turn + i * GOLDEN + between(random, -0.3, 0.3);
      const wide = 0.235 * Math.min(1, 0.65 + t * 1.6) * (1 - t) ** 0.6 * between(random, 0.55, 1.08);
      return {
        at: [from[0] + Math.cos(angle) * wide, lerp(0.46, 1.02, t) + between(random, -0.02, 0.02), from[2] + Math.sin(angle) * wide] as Vec3,
        size: lerp(0.24, 0.1, t) * between(random, 0.8, 1.15),
      };
    });
  },
  girth: ({ t, trunk }) => (trunk ? flare(t) : 1),
  bark({ at, thick, angle }, seed) {
    const patch = noise(seed, Math.cos(angle) * 2, at[1] * 24, Math.sin(angle) * 2);
    // The foot of an old birch is dark and rough.
    const old = ease(0.09, -0.01, at[1]) * lerp(0.1, 1.5, patch);
    return mix(mix(TWIG, mix(WHITE, CREAM, patch * 0.8), ease(0.1, 0.32, thick)), MARK, clamp(old));
  },
  extras: marks,
  leaves,
};

const flare = (t: number) => 1 + 0.6 * clamp(1 - t / 0.2) ** 2;

/** Dark dashes around the white trunk, larger towards the foot. */
function marks(shape: ShapeBuilder, path: readonly Vec3[], radius: readonly number[], random: Random): void {
  for (let i = 0; i < 64; i++) {
    const up = between(random, 0.05, 0.86) ** 1.25 * (path.length - 1);
    const [below, part] = [Math.floor(up), up % 1];
    const [from, to] = [path[below]!, path[below + 1]!];
    const r = lerp(radius[below]!, radius[below + 1]!, part) * flare(up / (path.length - 1)) * 1.03;
    const center = along(from, subtract(to, from), part);
    const middle = random() * Math.PI * 2;
    const half = between(random, 0.3, 0.9);
    const high = r * between(random, 0.05, 0.16) * lerp(2.2, 0.8, clamp((up / path.length) * 2.5));
    const corners = [-1, 0, 1].flatMap((edge) => {
      const angle = middle + edge * half;
      const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
      const tall = edge === 0 ? high : high * 0.25;
      return [-tall, tall].map((y) => shape.vertex(along(along(center, out, r), [0, 1, 0], y), out, MARK));
    });
    shape.grid(corners, 2);
  }
}

/** Thin twigs that arch over and hang, with leaves all along them. */
function leaves(shape: ShapeBuilder, { at, out, size, age, light, growth, tint }: Bunch, random: Random): void {
  const turn = Math.atan2(out[2], out[0]);
  const twigs = 3;
  for (let i = 0; i < twigs; i++) {
    const own = createRandom(deriveSeed(Math.floor(random() * 1e9), i));
    const heading = turn + (i - 1) * 1.5 + between(own, -0.5, 0.5);
    const droop = between(own, 1.7, 2.3);
    const long = size * between(own, 0.75, 1.15) * ease(0, 0.4, age);
    const path = bend(at, 4, long, () => heading, (t) => 0.75 - droop * t ** 0.7);
    thread(shape, path, 0.0016 * lerp(0.6, 1, growth), TWIG);
    const count = 17;
    for (let leaf = 0; leaf < count; leaf++) {
      const t = (leaf + 0.6) / count;
      const open = ease(0, 0.5, age - t * 0.45);
      const [turnBy, tilt] = [leaf * GOLDEN + between(own, -0.5, 0.5), between(own, -0.7, 0.1)];
      const grown = between(own, 0.024, 0.035) * lerp(0.75, 1, growth);
      const gold = own() < 0.05;
      const lit = clamp(lerp(0.35, 1, light) * between(own, 0.6, 1.15));
      if (open <= 0) continue;
      const step = Math.min(Math.floor(t * 4), 3);
      const root = along(path[step]!, subtract(path[step + 1]!, path[step]!), t * 4 - step);
      const forward = unit([Math.cos(turnBy), tilt, Math.sin(turnBy)]);
      const level = unit(cross(forward, [0, 1, 0]));
      const face = cross(stray(level, 0.4, own), forward);
      const color = gold ? GOLD : mix(mix(SHADE, LEAF, lit), FRESH, clamp(lit * (0.45 + tint * 0.3)));
      const away: Vec3 = [Math.cos(heading) * 0.6, 0.7, Math.sin(heading) * 0.6];
      leaflet(shape, root, forward, unit(face), away, grown * open, grown * open * 0.36, mix(color, SHADE, 0.35), color);
    }
  }
}
