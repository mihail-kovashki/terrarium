import type { Random } from "../random";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lathe, lerp, scale } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, leaflet, rootFlare, scatter, shading, stray, thread, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Apple tree",
  group: "trees",
  foot: 0.065,
  rustle: { brushes: 7, spread: 0.3, frequency: 3100, fade: 0.036, level: 0.1 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, APPLE),
} satisfies Species;

const [DARK, BARK, PALE] = [linear("#3b322b"), linear("#75665a"), linear("#a3978a")];
const [SHADE, LEAF, FRESH] = [linear("#3f5a2f"), linear("#739048"), linear("#a5b768")];
const [HEART, BLUSH, PETAL] = [linear("#d9a9a0"), linear("#e4b9c2"), linear("#f5edec")];
const [UNRIPE, RED, DEEP] = [linear("#a9b35a"), linear("#b53a31"), linear("#7f1f22")];

const APPLE: Tree = {
  mossy: true,
  bare: 0.55,
  rise: 0.6,
  bow: 0.05,
  crooked: 0.06,
  twig: 0.0039,
  thicken: 0.52,
  sides: 9,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.08, 0.3);
    return bend([0, -0.03, 0], 11, between(random, 0.27, 0.34), (t) => heading + t * 2, (t) => Math.PI / 2 - lean * Math.cos(t * 3.6));
  },
  // A round, full crown that is wider than it is high, and hangs a little at the sides.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.17, 0.21);
    const count = 34;
    return Array.from({ length: count }, (_, i) => {
      // Points spread evenly over a ball, without its underside.
      const y = lerp(1, -0.45, (i + 0.5) / count);
      const r = Math.sqrt(1 - y * y) * (i % 5 === 0 ? 0.5 : 1) * between(random, 0.9, 1.06);
      const angle = turn + i * GOLDEN;
      const [x, z] = [fork[0] * 0.5 + Math.cos(angle) * r * 0.27, fork[2] * 0.5 + Math.sin(angle) * r * 0.27];
      const inside = Math.min(1, 0.29 / Math.hypot(x, z));
      return { at: [x * inside, fork[1] + 0.19 + y * high, z * inside] as Vec3, size: between(random, 0.075, 0.095) };
    });
  },
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? rootFlare(t, angle, seed, 0.7) * lerp(0.88, 1.12, noise(seed, Math.cos(angle) * 2, t * 10, Math.sin(angle) * 2)) : 1,
  bark({ at, angle }, seed) {
    const scale = noise(seed, Math.cos(angle) * 4, at[1] * 30, Math.sin(angle) * 4);
    return mix(DARK, mix(BARK, PALE, scale * 1.3 - 0.4), lerp(0.4, 1, ease(-0.02, 0.1, at[1])) * lerp(0.7, 1, scale));
  },
  leaves,
};

function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  // The blossom comes and goes before the first apples show.
  const bloom = ease(0.4, 0.54, growth) * (1 - ease(0.62, 0.76, growth));
  scatter(bunch, 29, 0.8, 0.9, random, ({ at, out, forward, light: lit, open, index }) => {
    const face = stray([out[0] * 0.8, 0.9, out[2] * 0.8], 0.5, random);
    const way = turned(forward, face, between(random, -1, 1));
    const long = between(random, 0.038, 0.054) * open * lerp(0.75, 1, growth);
    const shade = clamp(lit * lerp(0.5, 1, light) * between(random, 0.7, 1.15));
    const color = mix(mix(SHADE, LEAF, shade), FRESH, clamp(shade * 0.35 + tint * 0.12 + (index % 7 === 0 ? 0.25 : 0)));
    leaflet(shape, at, way, face, out, long, long * 0.28, mix(color, SHADE, 0.4), color);
  });

  scatter(bunch, 9, 0.95, 0.3, random, ({ at, out, light: lit, open, index }) => {
    const face = stray(out, 0.4, random);
    const size = between(random, 0.017, 0.022) * open * ease(0, 0.6, bloom - ((index * 0.618034) % 1) * 0.4);
    const turn = random() * 6;
    if (size < 1e-4) return;
    const petal = mix(BLUSH, PETAL, clamp(lit * lerp(0.6, 1.1, light) + tint * 0.15));
    const normal = shading(out, face);
    for (let i = 0; i < 5; i++) {
      const way = turned([0.3, 0.2, 1], face, turn + (i * Math.PI * 2) / 5);
      const side = scale(cross(face, way), size * 0.52);
      const rim = along(along(at, way, size), face, size * 0.3);
      facet(shape, at, along(rim, side, -1), along(rim, side, 1), normal, HEART, petal, petal, 0.25);
    }
  });

  const apples = [0, 1, 1, 1, 2][Math.floor(random() * 5)]!;
  for (let i = 0; i < apples; i++) {
    const ripe = ease(0.66 + random() * 0.1, 1, growth);
    const angle = Math.atan2(bunch.out[2], bunch.out[0]) + between(random, -1.2, 1.2);
    const [away, below, size] = [between(random, 0.5, 0.8), between(random, 0, 0.28), between(random, 0.018, 0.0225)];
    if (ripe > 0) hang(shape, add(bunch.at, scale([Math.cos(angle) * away, -below, Math.sin(angle) * away], bunch.size)), size * ripe, ripe, angle);
  }
}

/** An apple on its stalk, red where the sun reaches it and still greenish on the other side. */
function hang(shape: ShapeBuilder, at: Vec3, size: number, ripe: number, sun: number): void {
  thread(shape, [at, along(at, [0, 1, 0], size * 2)], size * 0.07, DARK);
  const profile = [[0, -0.82], [0.62, -0.76], [1, 0.02], [0.72, 0.68], [0, 0.55]] as const;
  lathe(shape, at, profile.map(([r, y]) => [r * size, y * size] as const), {
    sides: 7,
    color: (t, angle) => mix(UNRIPE, mix(DEEP, RED, 0.3 + t), clamp(ripe * 1.3 - 0.25 + Math.cos(angle - sun) * 0.18 - (t === 1 ? 0.35 : 0))),
    glow: () => 0.08,
  });
}
