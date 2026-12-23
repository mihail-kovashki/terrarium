import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, along, bend, between, blade, clamp, ease, GOLDEN, lathe, lerp, scale, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";

export default {
  label: "Tree fern",
  group: "ferns and leaves",
  turns: "evergreen",
  foot: 0.08,
  rustle: { brushes: 8, spread: 0.34, frequency: 2700, fade: 0.036, level: 0.12 },
  grow: treeFern,
} satisfies Species;

/** Fronds already open when it is planted. */
const FIRST = 6;
/** Fronds that are still curled up when it is mature. */
const CROSIERS = 3;
const STEPS = 13;
/** Below this the stalk of a frond is bare. */
const STALK = 0.13;

const EARTHY = linear("#4c3a2b");
const FIBRE = linear("#735840");
const PALE_FIBRE = linear("#91704c");
const RACHIS = linear("#80754a");
const DEEP = linear("#3f6238");
const LEAF = linear("#6d9449");
const FRESH = linear("#b3c56e");

interface Habit {
  fronds: number;
  turn: number;
  size: number;
  tint: number;
  /** The middle of the crown, now, and how thick the trunk is there. */
  top: Vec3;
  thick: number;
}

function treeFern(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const size = between(whole, 0.9, 1.06);
  const lean = { towards: whole() * Math.PI * 2, by: between(whole, 0, 0.16) };
  const height = between(whole, 0.25, 0.4) * lerp(0.3, 1, growth);
  const thick = between(whole, 0.026, 0.034) * lerp(0.6, 1, growth);
  const trunk = bend([0, -0.025, 0], 7, height + 0.025, () => lean.towards, (t) => Math.PI / 2 - lean.by * (1.6 - 1.2 * t));
  const habit: Habit = {
    fronds: 12 + Math.floor(whole() * 3) + CROSIERS,
    turn: whole() * Math.PI * 2,
    size,
    tint: between(whole, -0.18, 0.18),
    top: trunk.at(-1)!,
    thick,
  };
  // It stands stiffly, so all of it tilts together on a slope.
  shape.leaf([0, 0, 0], () => {
    addTrunk(shape, whole, trunk, thick);
    for (let i = 0; i < habit.fronds; i++) addFrond(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  });
  return shape.build();
}

function addTrunk(shape: ShapeBuilder, random: Random, path: readonly Vec3[], thick: number): void {
  const shades = Array.from({ length: 64 }, () => random());
  tube(shape, path, {
    sides: 9,
    // Roots thicken the foot, and the stubs of old fronds the crown.
    radius: (t) => thick * (1 + 0.55 * (1 - t) ** 3 + 0.2 * ease(0.7, 1, t)),
    color: (t) => mix(mix(EARTHY, FIBRE, t * 1.6), PALE_FIBRE, 0.2 * t),
  });
  // A felt of fibres and the stubs of old fronds, all pointing up.
  const stubs = 38;
  for (let k = 0; k < stubs; k++) {
    const t = (k + 0.5) / stubs;
    const place = t * (path.length - 1);
    const below = path[Math.floor(place)]!;
    const above = path[Math.floor(place) + 1]!;
    const at: Vec3 = [lerp(below[0], above[0], place % 1), lerp(below[1], above[1], place % 1), lerp(below[2], above[2], place % 1)];
    const angle = k * GOLDEN;
    const out: Vec3 = [Math.cos(angle), 0, Math.sin(angle)];
    const radius = thick * (1 + 0.55 * (1 - t) ** 3 + 0.2 * ease(0.7, 1, t));
    const long = thick * lerp(0.9, 1.9, shades[k]!);
    const foot = along(at, out, radius * 0.82);
    const shade = shades[(k * 7) % 64]!;
    tube(shape, [foot, add(foot, [out[0] * thick * 0.36, long * 0.5, out[2] * thick * 0.36]), add(foot, [out[0] * thick * 0.45, long, out[2] * thick * 0.45])], {
      sides: 3,
      radius: (s) => thick * 0.21 * (1 - s * 0.8),
      color: (s) => mix(mix(EARTHY, FIBRE, 0.3 + shade * 0.7), PALE_FIBRE, s * lerp(0.4, 1, shade)),
    });
  }
  lathe(shape, along(path.at(-1)!, [0, 1, 0], -0.004), [[thick * 1.25, 0], [thick * 0.8, thick * 0.6], [0, thick * 0.8]], {
    sides: 8,
    color: (t) => mix(FIBRE, PALE_FIBRE, t),
  });
}

function addFrond(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  const open = habit.fronds - CROSIERS;
  const rank = clamp((i - FIRST) / (open - FIRST - 1));
  const born =
    i < FIRST ? -0.95 + i * 0.07 : i < open ? lerp(-0.2, 0.42, rank) : 0.6 + (i - open) * 0.09 + between(random, 0, 0.03);
  const age = clamp((growth - born) / 0.58);
  if (age <= 0) return;

  const heading = habit.turn + i * GOLDEN + between(random, -0.22, 0.22);
  const length = habit.size * between(random, 0.34, 0.4) * lerp(0.42, 1, growth) * (1 - 0.82 * (1 - age) ** 2) * ease(0, 0.25, age);
  const settled = ease(0.25, 1, age);
  // Fronds sink as younger ones open above them.
  const sunk = ease(0.6, 2, (growth - born) / 0.58);
  const rise = lerp(1.5, lerp(1.0, 0.5, sunk), settled) + between(random, -0.08, 0.08);
  const droop = between(random, 1.15, 1.5) * settled;
  const sway = between(random, -0.3, 0.3);
  /** Unrolled below this point, and still curled up above it. */
  const unrolled = lerp(0.42, 1.3, ease(0.4, 0.95, age));
  const tint = clamp(0.5 + habit.tint + between(random, -0.18, 0.18));
  const young = 1 - ease(0.5, 1, age);
  const tone = (s: number) => mix(mix(DEEP, LEAF, tint + s * 0.45), FRESH, 0.75 * young + 0.3 * s ** 3);

  const pitch = (s: number) => rise - droop * s ** 1.5 + (s > unrolled ? 4.6 * Math.log((1.12 - unrolled) / (1.12 - s)) : 0);
  const from = add(habit.top, [Math.cos(heading) * habit.thick * 0.6, 0.004, Math.sin(heading) * habit.thick * 0.6]);
  // Shorter steps towards the tip, where the curl is tightest.
  const sOf = (step: number) => 1 - (1 - step / STEPS) ** 1.5;
  const path: Vec3[] = [from];
  for (let step = 0; step < STEPS; step++) {
    const [a, b] = [sOf(step), sOf(step + 1)];
    const s = (a + b) / 2;
    path.push(bend(path[step]!, 1, length * (b - a), () => heading + sway * s * s, () => pitch(s))[1]!);
  }
  const thickness = 0.0052 * lerp(0.6, 1, growth) * ease(0, 0.3, age);
  tube(shape, path, {
    sides: 3,
    radius: (_, step) => {
      const s = sOf(step);
      return thickness * lerp(1.25, 0.3, s) * (1 + 1.8 * ease(unrolled - 0.2, unrolled + 0.2, s) * (1 - s));
    },
    color: (_, step) => mix(mix(FIBRE, RACHIS, sOf(step) * 5), tone(sOf(step)), ease(0.1, 0.9, sOf(step)) * 0.7),
  });

  const pairs = 19;
  for (let pair = 0; pair < pairs; pair++) {
    const t = (pair + 0.5) / pairs;
    const s = lerp(STALK, 0.99, t);
    const place = (1 - (1 - s) ** (1 / 1.5)) * STEPS;
    const below = path[Math.floor(place)]!;
    const above = path[Math.min(Math.floor(place) + 1, STEPS)]!;
    const forward = unit([above[0] - below[0], above[1] - below[1], above[2] - below[2]]);
    const at = along(below, [above[0] - below[0], above[1] - below[1], above[2] - below[2]], place % 1);
    const flat = heading + sway * s * s;
    const side: Vec3 = [-Math.sin(flat), 0, Math.cos(flat)];
    const spread = 1 - ease(unrolled - 0.3, unrolled + 0.05, s);
    // Long in the middle and short at both ends, as a frond of a tree fern is.
    const reach = length * 0.29 * Math.min(1, 0.4 + t * 2) * (1 - t ** 2.2) ** 0.8 * lerp(0.08, 1, spread) + length * 0.012;
    const sweep = lerp(0.12, 0.75, t);
    for (const hand of [-1, 1]) {
      const long = reach * between(random, 0.92, 1.08);
      const out = add(scale(side, hand * Math.cos(sweep)), scale(forward, Math.sin(sweep)));
      const hang = between(random, 0.28, 0.5);
      const points = [0, 0.5, 1].map((u) => along(along(at, out, long * u), [0, 1, 0], -long * hang * u * u));
      blade(shape, points, {
        side: scale(forward, -hand),
        width: (u) => ((length * (1 - STALK)) / pairs) * 0.56 * (1 - u ** 2.4),
        fold: -0.25,
        soften: [0, 0.8, 0],
        color: (u, edge) => mix(mix(tone(s), DEEP, 0.4 * (1 - u) + (edge ? 0 : 0.12)), FRESH, 0.22 * u),
        glow: 0.1,
      });
    }
  }
}
