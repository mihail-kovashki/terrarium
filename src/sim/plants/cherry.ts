import type { Random } from "../random";
import { along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, leaflet, rootFlare, scatter, shading, stray, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Cherry blossom",
  group: "trees",
  turns: "blossoms",
  foot: 0.065,
  rustle: { brushes: 7, spread: 0.3, frequency: 3300, fade: 0.036, level: 0.09 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, CHERRY),
} satisfies Species;

const [DARK, BARK, BAND] = [linear("#2c2321"), linear("#5a4742"), linear("#8c766c")];
const [HEART, PINK, PALE] = [linear("#b8637a"), linear("#dba6b3"), linear("#f2e0e1")];
const [SHADE, LEAF, BRONZE] = [linear("#4d6136"), linear("#86a052"), linear("#a5764f")];

const CHERRY: Tree = {
  mossy: true,
  bare: 0.55,
  rise: 0.6,
  bow: 0.07,
  crooked: 0.07,
  twig: 0.0044,
  thicken: 0.5,
  sides: 9,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const swing = between(random, 0.25, 0.5);
    return bend([0, -0.03, 0], 14, between(random, 0.27, 0.35), (t) => heading + t * 2, (t) => Math.PI / 2 - swing * Math.cos(t * 4.2));
  },
  // A wide, low cloud with gaps, where the dark branches show.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.34, 0.42);
    const count = 36;
    return Array.from({ length: count }, (_, i) => {
      const angle = turn + i * GOLDEN;
      const r = Math.sqrt((i + 0.5) / count);
      const inner = i % 3 === 0 ? 0.62 : 1;
      const size = between(random, 0.07, 0.095);
      const [x, z] = [fork[0] * 0.5 + Math.cos(angle) * r * 0.29 * inner, fork[2] * 0.5 + Math.sin(angle) * r * 0.29 * inner];
      const inside = Math.min(1, (0.37 - size) / Math.hypot(x, z));
      const y = 0.44 + high * Math.sqrt(1 - r * r * 0.92) * inner + between(random, -0.03, 0.03);
      return { at: [x * inside, y, z * inside] as Vec3, size };
    });
  },
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? rootFlare(t, angle, seed, 0.75) * lerp(0.9, 1.1, noise(seed, Math.cos(angle) * 2, t * 10, Math.sin(angle) * 2)) : 1,
  bark({ at, angle, thick }, seed) {
    // Pale bands run around the trunk of a cherry.
    const band = noise(seed, Math.cos(angle), at[1] * 48, Math.sin(angle));
    const color = mix(mix(DARK, BARK, 0.5 + band * 0.5), BAND, ease(0.6, 0.85, band) * thick * 0.7);
    return mix(DARK, color, lerp(0.4, 1, ease(-0.02, 0.1, at[1])));
  },
  leaves,
};

function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  // Leaves come first, and shrink away as the blossom opens. A few stay.
  const bloom = ease(0.5, 0.95, growth);
  scatter(bunch, 12, 0.7, 0.8, random, ({ at, out, forward, light: lit, open, index }) => {
    const face = stray([out[0] * 0.7, 1, out[2] * 0.7], 0.5, random);
    const way = turned(forward, face, between(random, -1, 1));
    const long = between(random, 0.042, 0.058) * open * (index % 6 === 0 ? lerp(1, 0.6, bloom) : 1 - bloom);
    if (long < 1e-4) return;
    const color = mix(mix(SHADE, LEAF, lit * lerp(0.6, 1, light)), BRONZE, clamp(0.1 + bloom * 0.5 + tint * 0.12));
    leaflet(shape, at, way, face, out, long, long * 0.3, mix(color, SHADE, 0.4), color);
  });
  if (bloom <= 0) return;
  scatter(bunch, 19, 0.75, 0.9, random, ({ at, out, light: lit, open, index }) => {
    const face = stray(out, 0.55, random);
    const opens = ease(0, 0.5, bloom - ((index * 0.618034) % 1) * 0.5);
    const size = between(random, 0.0145, 0.0205) * open * opens;
    if (size < 1e-4) return;
    const shade = clamp(lit * lerp(0.6, 1.05, light) * between(random, 0.8, 1.1));
    const petal = mix(PINK, PALE, clamp(shade * (0.85 - tint * 0.35)));
    blossom(shape, at, face, out, size, opens, mix(HEART, petal, 0.35), petal, random() * 6);
  });
}

/** Five petals in a shallow cup that opens. The light that comes through them keeps their backs from turning grey. */
function blossom(shape: ShapeBuilder, at: Vec3, face: Vec3, out: Vec3, size: number, opens: number, heart: Vec3, petal: Vec3, turn: number): void {
  const normal = shading(out, face);
  const lift = lerp(1.4, 0.3, opens);
  for (let i = 0; i < 5; i++) {
    const way = turned([0.3, 0.2, 1], face, turn + (i * Math.PI * 2) / 5);
    const side = scale(cross(face, way), size * 0.5);
    const rim = along(along(at, way, size), face, size * lift);
    facet(shape, at, along(rim, side, -1), along(rim, side, 1), normal, heart, petal, petal, 0.5);
  }
}
