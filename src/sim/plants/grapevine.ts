import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, cross, dot, ease, GOLDEN, lathe, lerp, scale, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import type { Species } from "../species";

export default {
  label: "Vine bush",
  group: "ferns and leaves",
  foot: 0.1,
  rustle: { brushes: 6, spread: 0.36, frequency: 1700, fade: 0.05, level: 0.13 },
  grow: grapevine,
} satisfies Species;

const BARK = linear("#4d3b2d");
const GREY = linear("#86705a");
const CANE = linear("#9a7a4c");
const DEEP = linear("#3f662f");
const LEAF = linear("#6d9a3f");
const FRESH = linear("#a9c65c");
const VEIN = linear("#bdd07f");
const UNRIPE = linear("#8fae55");
const GRAPE = linear("#4b2a58");
const BLOOM = linear("#8878a8");

const ARMS = 6;
const LEAVES = 9;

/** An old vine kept low, as where the wind is strong: a knotted foot, canes that lie close to the ground, and grapes under the leaves. */
function grapevine(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.92, 1.1) * lerp(0.5, 1, growth);
  const tint = between(whole, -0.12, 0.12);
  const lean = whole() * Math.PI * 2;
  const trunk = bend([0, -0.02, 0], 6, 0.12 * size, (t) => lean + t * 2.4, (t) => 1.35 - Math.sin(t * 5) * 0.35);
  tube(shape, trunk, {
    sides: 8,
    radius: (t, i) => size * (0.03 - 0.008 * t + (i % 2) * 0.004),
    color: (t, i, angle) => mix(BARK, GREY, 0.35 + 0.4 * Math.sin(angle * 3 + i) + t * 0.2),
  });
  const head = trunk.at(-1)!;

  for (let arm = 0; arm < ARMS; arm++) {
    const random = createRandom(deriveSeed(seed, arm + 1));
    const starts = -0.3 + arm * 0.07;
    const out = ease(starts, starts + 0.8, growth);
    if (out <= 0) continue;
    const heading = turn + (arm / ARMS) * Math.PI * 2 + between(random, -0.3, 0.3);
    const curl = between(random, -0.9, 0.9);
    const reach = size * between(random, 0.24, 0.32) * lerp(0.3, 1, out);
    const rise = between(random, 0.6, 1);
    const cane = bend(head, 9, reach, (t) => heading + curl * t, (t) => rise - t * (rise + 0.25));
    tube(shape, cane, {
      sides: 5,
      radius: (t) => size * lerp(0.0085, 0.0022, t),
      color: (t) => mix(GREY, mix(CANE, LEAF, t * 0.6), Math.min(t * 3, 1)),
    });
    for (let n = 0; n < LEAVES; n++) {
      const leaf = createRandom(deriveSeed(seed, 100 + arm * 20 + n));
      const open = ease(n * 0.05, n * 0.05 + 0.4, out);
      const at = cane[Math.min(1 + n, 9)]!;
      addLeaf(shape, leaf, at, heading + n * GOLDEN, size * lerp(1.05, 0.7, n / LEAVES), open, tint);
    }
    if (arm % 2 === 0) addGrapes(shape, random, cane[4]!, size, ease(0.5, 0.95, growth) * out, ease(0.7, 1, growth));
  }
  return shape.build();
}

const COLUMNS = 20;

/** Five pointed lobes, held out level on a thin stalk. */
function addLeaf(shape: ShapeBuilder, random: Random, foot: Vec3, heading: number, size: number, open: number, tint: number): void {
  const radius = size * between(random, 0.05, 0.068) * open;
  const tall = size * between(random, 0.015, 0.06) * open;
  const far = size * between(random, 0.02, 0.05) * open;
  const tilt = between(random, 0.2, 0.75);
  const shade = tint + between(random, -0.2, 0.25);
  if (open <= 0) return;
  const out: Vec3 = [Math.cos(heading), 0, Math.sin(heading)];
  const top = add(foot, [out[0] * far, tall, out[2] * far]);
  const axis = unit(add([0, 1, 0], scale(out, tilt)));
  const right = unit(along(out, axis, -dot(out, axis)));
  const front = cross(right, axis);
  const rows = [0.004, 0.55, 1].map((ring) =>
    Array.from({ length: COLUMNS + 1 }, (_, c): Vec3 => {
      const angle = (c / COLUMNS) * Math.PI * 2;
      const back = Math.abs(Math.PI - angle);
      const edge = (0.6 + 0.4 * Math.abs(Math.cos(angle * 2.5)) ** 0.8) * (1 - 0.65 * Math.exp(-(back ** 2) / 0.1));
      const level = along(scale(right, Math.cos(angle)), front, Math.sin(angle));
      const lift = radius * (0.16 * ring - 0.34 * ring ** 2.5 + (1 - open) * 0.8 * ring);
      return along(along(top, level, radius * ring * lerp(1, edge, ring)), axis, lift);
    }),
  );
  shape.leaf(foot, () => {
    tube(shape, [foot, top], { sides: 3, radius: () => 0.0022 * size * open, color: () => CANE });
    sheet(shape, rows, {
      closed: true,
      soften: [0, 0.6, 0],
      glow: 0.08,
      color: (ring, c) => mix(mix(mix(DEEP, LEAF, 0.45 + shade + ring * 0.2), FRESH, (1 - open) * 0.8 + (ring === 2 ? 0.2 : 0)), VEIN, ring === 0 ? 0.7 : c % 4 === 0 ? 0.35 : 0),
    });
  });
}

/** A bunch that hangs from a cane, wide at the top and pointed below. It darkens as it ripens. */
function addGrapes(shape: ShapeBuilder, random: Random, from: Vec3, size: number, grown: number, ripe: number): void {
  if (grown <= 0) return;
  const spin = random() * Math.PI * 2;
  const late = random() * 0.5;
  const berry = 0.0125 * size * grown;
  const hang = Math.max(Math.min(0.085 * size, from[1] - 0.01), 0.03) * grown;
  shape.leaf(from, () => {
    for (let i = 0; i < 17; i++) {
      const t = i / 16;
      const wide = berry * 2.1 * (1 - t) ** 0.7;
      const at: Vec3 = [from[0] + Math.cos(spin + i * GOLDEN) * wide, from[1] - 0.008 - t * hang, from[2] + Math.sin(spin + i * GOLDEN) * wide];
      const color = mix(UNRIPE, GRAPE, ripe * 1.5 - late * random());
      lathe(shape, at, [[0, -1], [0.8, -0.6], [1, 0], [0.8, 0.6], [0, 1]].map(([r, h]) => [r! * berry, h! * berry] as const), {
        sides: 6,
        color: (up) => mix(color, BLOOM, up * 0.35),
      });
    }
  });
}
