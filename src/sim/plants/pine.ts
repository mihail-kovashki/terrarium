import { bend, between, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, along } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, rootFlare, scatter, stray, type Tree } from "../shapes/tree";
import type { Random } from "../random";
import type { Species } from "../species";

export default {
  label: "Dwarf pine",
  group: "trees",
  turns: "evergreen",
  foot: 0.1,
  rustle: { brushes: 5, spread: 0.24, frequency: 4200, fade: 0.03, level: 0.1 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, PINE),
} satisfies Species;

const [CRACK, BARK, FLAKE] = [linear("#3f342e"), linear("#8a7a6d"), linear("#b8a797")];
const [SHADE, NEEDLE, TIP] = [linear("#222b20"), linear("#50684b"), linear("#9aa873")];

const PINE: Tree = {
  mossy: true,
  bare: 0.3,
  rise: 0.25,
  bow: 0.05,
  crooked: 0.05,
  twig: 0.0125,
  thicken: 0.52,
  sides: 10,
  // Swings one way and then back, as if shaped by years of wind.
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const swing = between(random, 0.55, 0.85);
    const twist = between(random, 0.5, 1.3) * (random() < 0.5 ? -1 : 1);
    return bend([0, -0.03, 0], 24, between(random, 0.74, 0.88), (t) => heading + twist * t, (t) => Math.PI / 2 - swing * Math.sin(t * 7.2 + 0.5) * (1 - t * 0.45));
  },
  crown(random, trunk) {
    const top = trunk.at(-1)!;
    const pads = [{ at: along(top, [0, 1, 0], 0.035) as Vec3, size: between(random, 0.12, 0.145) }];
    const count = 7 + Math.floor(random() * 3);
    const turn = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const from = trunk[Math.round(lerp(0.42, 0.88, t) * (trunk.length - 1))]!;
      const angle = turn + i * GOLDEN * 0.92 + between(random, -0.3, 0.3);
      const size = lerp(0.145, 0.095, t) * between(random, 0.85, 1.12);
      const reach = lerp(0.27, 0.14, t) * between(random, 0.8, 1.1);
      const [x, z] = [from[0] + Math.cos(angle) * reach, from[2] + Math.sin(angle) * reach];
      const inside = Math.min(1, (0.36 - size) / Math.hypot(x, z));
      pads.push({ at: [x * inside, from[1] + between(random, 0, 0.05), z * inside], size });
    }
    return pads;
  },
  girth: ({ t, angle, trunk }, seed) =>
    trunk ? rootFlare(t, angle, seed, 0.6) * lerp(0.86, 1.14, noise(seed, Math.cos(angle) * 2, t * 20, Math.sin(angle) * 2)) : 1,
  bark({ at, thick }, seed) {
    // Plates of old bark, with dark cracks between them.
    const plate = noise(seed, at[0] * 75, at[1] * 42, at[2] * 75);
    const color = mix(mix(CRACK, BARK, ease(0.2, 0.5, plate)), FLAKE, ease(0.5, 0.8, plate));
    return mix(mix(CRACK, color, 0.35 + ease(-0.02, 0.1, at[1]) * 0.65), BARK, 0.4 * (1 - thick));
  },
  leaves: pad,
};

/** A flat cloud of needles over a dark heart, which keeps the pad from looking hollow. */
function pad(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { at, size, age, tint, growth, light } = bunch;
  const swell = size * ease(0, 0.45, age);
  const sides = 12;
  const turn = random() * 6;
  const heart = ([[0, 0.02], [0.74, -0.06], [0.52, 0.18], [0, 0.29]] as const).map(([r, y], ring) =>
    Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2;
      // The rim is ragged, so that it ends in needles and not in a line.
      const wide = r * swell * (0.9 + 0.1 * Math.sin(angle * 3 + turn) + (ring === 1 ? (s % 2) * 0.3 - 0.15 : 0));
      return shape.vertex(
        along(at, [Math.cos(angle) * wide, y * swell, Math.sin(angle) * wide], 1),
        [Math.cos(angle) * r, ring < 2 ? -0.5 : 1, Math.sin(angle) * r],
        mix(SHADE, NEEDLE, ring * 0.09),
      );
    }),
  );
  for (let ring = 1; ring < heart.length; ring++) {
    for (let s = 0; s < sides; s++) {
      const [a, b] = [heart[ring - 1]!, heart[ring]!];
      const beside = (s + 1) % sides;
      shape.triangle(a[s]!, b[s]!, a[beside]!);
      shape.triangle(a[beside]!, b[s]!, b[beside]!);
    }
  }

  const fresh = clamp(0.35 + tint * 0.25 + 0.3 * (1 - growth));
  scatter(bunch, Math.round(560 * size), 0.36, 0.4, random, ({ at: root, out, light: lit, open }) => {
    const axis = stray(out, 0.35, random);
    const side = sideOf(axis);
    const front = cross(side, axis);
    const long = 0.034 * lerp(0.6, 1, growth) * open * between(random, 0.8, 1.2);
    const start = random() * 6;
    const shade = lit * lerp(0.7, 1, light) * between(random, 0.7, 1.15);
    for (let i = 0; i < 6; i++) {
      const angle = start + i * GOLDEN;
      const splay = lerp(0.35, 1.25, i / 5);
      const across = along(scale(side, Math.cos(angle)), front, Math.sin(angle));
      const way = along(scale(axis, Math.cos(splay)), across, Math.sin(splay));
      const flat = along(scale(side, -Math.sin(angle)), front, Math.cos(angle));
      const foot = mix(SHADE, NEEDLE, shade * 0.6);
      facet(
        shape,
        along(root, flat, -0.003),
        along(root, flat, 0.003),
        along(root, way, long),
        along(along(out, axis, 0.4), across, 0.35),
        foot,
        foot,
        mix(NEEDLE, TIP, shade * (0.45 + fresh)),
      );
    }
  });
}
