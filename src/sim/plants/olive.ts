import type { Random } from "../random";
import { along, between, clamp, cross, dot, ease, GOLDEN, lerp, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, growTree, leaflet, scatter, stray, type Target, type Tree, turned } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Olive tree",
  group: "trees",
  turns: "evergreen",
  foot: 0.09,
  rustle: { brushes: 7, spread: 0.3, frequency: 4000, fade: 0.03, level: 0.09 },
  grow: (seed, growth, elder) => growTree(seed, growth, elder, OLIVE),
} satisfies Species;

const [HOLLOW, BARK, PALE] = [linear("#403b39"), linear("#918a83"), linear("#c9c2b8")];
const [SHADE, LEAF, SILVER] = [linear("#54604a"), linear("#8d9a78"), linear("#d3d9c4")];

/** How many steps the trunk has up to where it forks. */
const STEPS = 15;

const OLIVE: Tree = {
  mossy: true,
  bare: 0.87,
  rise: 0.7,
  bow: 0.03,
  crooked: 0.055,
  twig: 0.0046,
  thicken: 0.54,
  sides: 12,
  carved: true,
  // An old trunk splits into strands that wind around each other. This is the main one, and `strands` adds the others.
  trunk(random) {
    const top = between(random, 0.24, 0.31);
    const [heading, lean] = [random() * Math.PI * 2, between(random, 0.01, 0.08)];
    const turn = random() * Math.PI * 2;
    const twist = between(random, 0.9, 1.9) * (random() < 0.5 ? -1 : 1);
    const apart = between(random, 0.036, 0.046);
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS;
      const out = apart * Math.sin(t * Math.PI) ** 0.8;
      const angle = turn + twist * t;
      return [
        Math.cos(heading) * lean * t + Math.cos(angle) * out,
        lerp(-0.03, top, t),
        Math.sin(heading) * lean * t + Math.sin(angle) * out,
      ] as Vec3;
    });
  },
  // A broad crown of uneven clouds, with a little sky between them.
  crown(random, trunk) {
    const fork = trunk.at(-1)!;
    const turn = random() * Math.PI * 2;
    const high = between(random, 0.35, 0.43);
    const clouds = 9;
    const targets: Target[] = [];
    for (let i = 0; i < clouds; i++) {
      const out = Math.sqrt((i + 0.3) / clouds);
      const angle = turn + i * GOLDEN + between(random, -0.3, 0.3);
      const reach = 0.225 * out * between(random, 0.85, 1.08);
      const [x, z] = [fork[0] * 0.8 + Math.cos(angle) * reach, fork[2] * 0.8 + Math.sin(angle) * reach];
      const y = fork[1] + 0.03 + high * Math.sqrt(1 - out * out * 0.93) + between(random, -0.05, 0.03);
      for (let k = 0; k < 3; k++) {
        const around = angle + k * 2.1 + 0.5;
        const [cx, cz] = [x + Math.cos(around) * 0.05, z + Math.sin(around) * 0.05];
        const inside = Math.min(1, 0.275 / Math.hypot(cx, cz));
        targets.push({ at: [cx * inside, y + between(random, -0.035, 0.035), cz * inside], size: between(random, 0.065, 0.09) });
      }
    }
    return targets;
  },
  girth: ({ t, angle, thick, trunk }, seed) => (trunk ? lerp(1, 1.4 * gnarl(seed, t, angle), ease(0.45, 0.8, thick)) : 1),
  bark: ({ at, angle, thick, t, trunk }, seed) =>
    mix(barkAt(seed, at[1], angle, trunk ? gnarl(seed, t, angle) : 1), BARK, 0.4 * (1 - thick)),
  extras: strands,
  leaves,
};

/** Cords of wood that wind up the trunk, with hollows between them. */
const gnarl = (seed: number, t: number, angle: number): number =>
  (1 + 0.15 * Math.cos(angle * 3 + t * 7 + seed) + 0.5 * (noise(seed, Math.cos(angle) * 2, t * 7, Math.sin(angle) * 2) - 0.5)) * (1 + 0.75 * clamp(1 - t / 0.3) ** 1.5);

function barkAt(seed: number, height: number, angle: number, swell: number): Vec3 {
  const grain = noise(seed, Math.cos(angle) * 6, height * 16, Math.sin(angle) * 6);
  const color = mix(BARK, PALE, grain * 1.2 - 0.3 + (swell - 1) * 1.2);
  return mix(HOLLOW, color, lerp(0.35, 1, ease(-0.02, 0.08, height)) * ease(0.68, 0.98, swell + grain * 0.1));
}

/** The other strands of the split trunk. They part from the main one at the ground and meet it again at the fork, so that light falls through between. */
function strands(shape: ShapeBuilder, path: readonly Vec3[], radius: readonly number[], random: Random): void {
  const [foot, fork] = [path[0]!, path[STEPS]!];
  const seed = Math.floor(random() * 1000);
  for (const [turn, girth] of [[Math.PI * between(random, 0.8, 1), 0.86], [Math.PI * between(random, 1.4, 1.55), between(random, 0.4, 0.6)]] as const) {
    const points = Array.from({ length: STEPS + 1 }, (_, i) => {
      const middle = along(foot, subtract(fork, foot), i / STEPS);
      const [x, , z] = subtract(path[i]!, middle);
      return along(middle, [x * Math.cos(turn) - z * Math.sin(turn), 0, x * Math.sin(turn) + z * Math.cos(turn)], 1.05);
    });
    strand(shape, points, (t, angle) => radius[Math.round(t * STEPS)]! * 1.4 * girth * (1 - 0.75 * ease(0.76, 1, t)) * gnarl(seed + turn, t, angle), (height, t, angle) => barkAt(seed, height, angle, gnarl(seed + turn, t, angle)));
  }
}

const SIDES = 10;

function strand(shape: ShapeBuilder, path: readonly Vec3[], radius: (t: number, angle: number) => number, color: (height: number, t: number, angle: number) => Vec3): void {
  const angles = Array.from({ length: SIDES }, (_, s) => (s / SIDES) * Math.PI * 2);
  const rings = path.map((at, i) => angles.map((angle) => along(at, [Math.cos(angle), 0, Math.sin(angle)], radius(i / (path.length - 1), angle))));
  const vertices = rings.map((ring, i) =>
    ring.map((point, s) => {
      const rise = subtract(rings[Math.min(i + 1, rings.length - 1)]![s]!, rings[Math.max(i - 1, 0)]![s]!);
      const round = subtract(ring[(s + 1) % SIDES]!, ring[(s + SIDES - 1) % SIDES]!);
      return shape.vertex(point, cross(rise, round), color(point[1], i / (path.length - 1), angles[s]!));
    }),
  );
  for (let i = 1; i < vertices.length; i++) {
    const [below, above] = [vertices[i - 1]!, vertices[i]!];
    for (let s = 0; s < SIDES; s++) {
      const next = (s + 1) % SIDES;
      shape.triangle(below[s]!, above[s]!, below[next]!);
      shape.triangle(below[next]!, above[s]!, above[next]!);
    }
  }
}

/** Small narrow leaves, grey-green above and silver below. Many show their pale side. */
function leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void {
  const { tint, light, growth } = bunch;
  scatter(bunch, 58, 0.8, 0.8, random, ({ at, out, forward, light: lit, open }) => {
    const face = stray(out, 0.7, random);
    const way = unit(along(turned(forward, face, between(random, -1.2, 1.2)), out, 0.35));
    const flat = unit(along(face, way, -dot(face, way)));
    const long = between(random, 0.032, 0.046) * open * lerp(0.75, 1, growth);
    const shade = clamp(lit * lerp(0.5, 1, light) * between(random, 0.7, 1.15));
    const silver = random() < 0.35 ? 0.75 : 0.15;
    const color = mix(mix(SHADE, LEAF, shade), SILVER, clamp(shade * (silver + 0.2 + tint * 0.12)));
    leaflet(shape, at, way, flat, out, long, long * 0.14, mix(color, SHADE, 0.35), color);
  });
}
