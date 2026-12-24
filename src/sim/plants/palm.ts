import type { Random } from "../random";
import { along, bend, between, clamp, cross, ease, GOLDEN, lerp, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, noise, type ShapeBuilder, type Vec3 } from "../shapes/shape";
import { type Bunch, facet, growTree, type Tree } from "../shapes/tree";
import type { Species } from "../species";

export default {
  label: "Dwarf palm",
  group: "trees",
  turns: "evergreen",
  foot: 0.06,
  rustle: { brushes: 5, spread: 0.3, frequency: 2800, fade: 0.045, level: 0.12 },
  grow: (seed, growth) => growTree(seed, growth, 0, PALM),
} satisfies Species;

const [SCAR, BARK, PALE] = [linear("#4a3a2c"), linear("#86705a"), linear("#ab9880")];
const [SHADE, LEAF, TIP, STALK, STRAW] = [linear("#35512f"), linear("#5e7d48"), linear("#9fae6b"), linear("#8f9a55"), linear("#b09a66")];

/** Each ring on the trunk is where an old frond was. */
const RINGS = 17;

const PALM: Tree = {
  bare: 1,
  rise: Math.PI / 2,
  bow: 0,
  crooked: 0,
  twig: 0.027,
  thicken: 0.5,
  trunk(random) {
    const heading = random() * Math.PI * 2;
    const lean = between(random, 0.06, 0.32);
    return bend([0, -0.03, 0], RINGS * 2, between(random, 0.42, 0.56), () => heading, (t) => Math.PI / 2 - lean * (1 - t) ** 0.8);
  },
  // A single bunch at the very top.
  crown: (_, trunk) => [{ at: along(trunk.at(-1)!, [0, 1, 0], 0.03), size: 0.365 }],
  // Every ring has a wide lip above a narrow waist, and the foot is swollen.
  girth: ({ t, trunk }) => (trunk ? (Math.round(t * RINGS * 2) % 2 ? 1.1 : 0.88) * lerp(1.45, 0.95, ease(0, 0.45, t)) : 0.9),
  bark({ t, at, angle, trunk }, seed) {
    if (!trunk) return BARK;
    const lip = Math.round(t * RINGS * 2) % 2;
    const worn = noise(seed, Math.cos(angle) * 3, t * 40, Math.sin(angle) * 3);
    return mix(SCAR, mix(BARK, PALE, worn), (lip ? 1 : 0.25) * lerp(0.45, 1, ease(-0.02, 0.12, at[1])));
  },
  leaves: fronds,
};

function fronds(shape: ShapeBuilder, { at, size, growth, tint }: Bunch, random: Random): void {
  const count = 15 + Math.floor(random() * 4);
  const turn = random() * Math.PI * 2;
  const droop = between(random, 0.85, 1.15);
  for (let i = 0; i < count; i++) {
    const [r1, r2, r3, r4, r5] = [random(), random(), random(), random(), random()] as [number, number, number, number, number];
    // The oldest hang lowest, and new ones come up through the middle.
    const born = lerp(-0.55, 0.62, i / (count - 1));
    const age = ease(born, born + 0.42, growth);
    if (age <= 0) continue;
    const settled = clamp((growth - born) / 1.5);
    const heading = turn + i * GOLDEN + (r1 - 0.5) * 0.4;
    const long = size * lerp(0.85, 1.1, r2) * age * lerp(0.95, 1.05, i / count);
    const start = lerp(1.45, 0.35, settled ** 0.8) + (r3 - 0.5) * 0.15;
    const arch = droop * lerp(0.5, 1.75, ease(0, 0.7, settled)) * lerp(0.85, 1.15, r4);
    const sway = (r5 - 0.5) * 0.5;
    const root: Vec3 = [at[0] + Math.cos(heading) * 0.005 * growth, at[1] - 0.03, at[2] + Math.sin(heading) * 0.005 * growth];
    const path = bend(root, 8, long, (t) => heading + sway * t, (t) => start - arch * t ** 1.3);
    frond(shape, path, long, age, clamp(0.5 + tint * 0.25 + (r2 - 0.5) * 0.4), 1 - settled);
  }
}

function frond(shape: ShapeBuilder, path: readonly Vec3[], long: number, age: number, tint: number, young: number): void {
  tube(shape, path, {
    sides: 3,
    radius: (t) => long * lerp(0.016, 0.003, t),
    color: (t) => mix(STRAW, STALK, ease(0, 0.2, t)),
  });
  const pairs = 17;
  const steps = path.length - 1;
  // Leaflets fold out from the middle as the frond opens.
  const open = ease(0.1, 0.9, age);
  for (let pair = 0; pair < pairs; pair++) {
    const t = lerp(0.14, 0.99, (pair + 0.5) / pairs);
    const step = Math.min(Math.floor(t * steps), steps - 1);
    const forward = unit(subtract(path[step + 1]!, path[step]!));
    const at = along(path[step]!, subtract(path[step + 1]!, path[step]!), t * steps - step);
    const side = sideOf(forward);
    const up = cross(side, forward);
    const reach = long * 0.34 * Math.min(1, 0.4 + t * 2.4) * (1 - t ** 3 * 0.72);
    const sweep = lerp(0.45, 1.15, t) + (1 - open) * 0.8;
    const half = long * 0.017;
    for (const hand of [-1, 1]) {
      const out = along(along([0, 0, 0], side, hand * Math.cos(sweep)), forward, Math.sin(sweep));
      const middle = along(along(at, out, reach * 0.5), up, reach * 0.1);
      const end = along(along(at, out, reach), [0, 1, 0], -reach * 0.22);
      const across = unit(cross(up, out));
      const normal = along(along(up, side, hand * 0.25), [0, 1, 0], 0.7);
      const base = mix(SHADE, LEAF, 0.35 + tint * 0.4);
      const body = mix(LEAF, TIP, tint * 0.35 + young * 0.35);
      const tip = mix(LEAF, TIP, 0.35 + tint * 0.5 + young * 0.2);
      facet(shape, at, along(middle, across, half), along(middle, across, -half), normal, base, body, body);
      facet(shape, end, along(middle, across, half), along(middle, across, -half), normal, tip, body, body);
    }
  }
}
