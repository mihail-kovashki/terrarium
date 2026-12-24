import { createRandom, deriveSeed, type Random } from "../random";
import { clamp, ease, lerp } from "./kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** Fronds already up when the fern is planted. They stay the smallest. */
const FIRST_FRONDS = 5;
const RACHIS_STEPS = 21;
/** Where the leaflets start along a frond. Below it the stalk is bare. */
const STALK = 0.16;
/** Fronds that an old fern adds at its heart, above the others. */
const LATE_FRONDS = 7;
const DRY = { deep: linear("#574a38"), leaf: linear("#8a7655"), fresh: linear("#ab9871") };
const BARK = linear("#4b3a2a");

export interface FrondColors {
  deep: Vec3;
  leaf: Vec3;
  /** For new growth, and towards the tips. */
  fresh: Vec3;
}

export interface FernPalette {
  /** The crown, and the foot of each stalk. */
  earthy: Vec3;
  /** The colours of one frond, from the oldest (0) to the newest (1). */
  frond(newness: number, random: Random): FrondColors;
}

/** a + b * s + c * t + d * u */
const along = (a: Vec3, b: Vec3, s: number, c: Vec3, t: number, d: Vec3, u: number): Vec3 => [
  a[0] + b[0] * s + c[0] * t + d[0] * u,
  a[1] + b[1] * s + c[1] * t + d[1] * u,
  a[2] + b[2] * s + c[2] * t + d[2] * u,
];

/** What makes one fern differ from the next as a whole. */
interface Habit {
  fronds: number;
  turn: number;
  size: number;
  /** Added to how upright the fronds stand, in radians. */
  upright: number;
  droop: number;
  /** Above 0 is yellower, below 0 is deeper. */
  tint: number;
  /** How old it is once mature, from 0 to 1. */
  elder: number;
  /** The height of the trunk that an old fern stands on. */
  trunk: number;
}

/**
 * A fern: a crown of fronds that come up rolled, one after another, and unroll.
 * An old one stands on a short trunk of its own making. Its first fronds dry and
 * hang down around it, while new ones go on unrolling at the heart.
 */
export function growFern(seed: number, growth: number, elder: number, palette: FernPalette): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const habit: Habit = {
    fronds: frondsOf(random),
    turn: random() * Math.PI * 2,
    size: lerp(0.92, 1.08, random()) * lerp(0.72, 1, growth) * lerp(1, 1.07, elder),
    upright: lerp(-0.03, 0.14, random()),
    droop: lerp(0.75, 1.1, random()),
    tint: lerp(-0.12, 0.12, random()),
    elder,
    trunk: lerp(0.07, 0.17, random()) * elder,
  };
  addCrown(shape, habit.size * lerp(0.35, 1, growth), palette.earthy, habit.trunk);
  if (elder > 0) addTrunk(shape, createRandom(deriveSeed(seed, 900)), habit);
  for (let i = 0; i < habit.fronds + (elder > 0 ? LATE_FRONDS : 0); i++) {
    // Its colours have a stream of their own, so that ferns of every palette have the same shape.
    const colors = palette.frond(newness(i, habit), createRandom(deriveSeed(seed, 1000 + i)));
    addFrond(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth, palette.earthy, colors);
  }
  return shape.build();
}

const frondsOf = (random: () => number): number => 13 + Math.floor(random() * 3);

/** How grown the fern is when a frond begins to unroll. The first are there from the start. */
const comesAt = (index: number, rank: number, random: () => number): number =>
  (index < FIRST_FRONDS ? -0.42 + index * 0.05 : lerp(0.02, 0.76, rank)) + 0.05 * random();
/** The same for one of its old age. */
const lateFrom = (late: number): number => late * 0.115;
/** From here on a frond is long enough to be noticed. */
const SEEN = 0.08;

/** How many fronds have come up so far, those of its old age with them. */
export function countFronds(seed: number, growth: number, elder: number): number {
  const fronds = frondsOf(createRandom(deriveSeed(seed, 0)));
  const own = Array.from({ length: fronds }, (_, i) => comesAt(i, newness(i, { fronds }), createRandom(deriveSeed(seed, i + 1))));
  const late = Array.from({ length: LATE_FRONDS }, (_, i) => lateFrom(i));
  return own.filter((born) => growth > born + SEEN).length + late.filter((born) => elder > born + SEEN).length;
}

/** 0 for the first fronds and the oldest of the later ones, 1 for the newest. */
const newness = (index: number, { fronds }: Pick<Habit, "fronds">) => clamp((index - FIRST_FRONDS) / (fronds - FIRST_FRONDS - 1));

/** The low brown mound that the fronds come out of. */
function addCrown(shape: ShapeBuilder, size: number, earthy: Vec3, height: number): void {
  const sides = 8;
  const top = shape.vertex([0, height + 0.02 * size, 0], [0, 1, 0], earthy);
  for (let i = 0; i < sides; i++) {
    const [x, z] = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)];
    shape.vertex([x * 0.028 * size, height + 0.012 * size, z * 0.028 * size], [x, 1, z], earthy);
    shape.vertex([x * 0.045 * size, height - 0.02, z * 0.045 * size], [x, 0.4, z], earthy);
  }
  for (let i = 0; i < sides; i++) {
    const inner = top + 1 + i * 2;
    const next = top + 1 + ((i + 1) % sides) * 2;
    shape.triangle(top, next, inner);
    shape.triangle(inner, next, inner + 1);
    shape.triangle(next, next + 1, inner + 1);
  }
}

/** A shaggy trunk, ringed by the stumps of fronds that are long gone. */
function addTrunk(shape: ShapeBuilder, random: Random, { trunk, elder, size }: Habit): void {
  const [sides, rings] = [9, 7];
  let below: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const up = ring / rings;
    const row = Array.from({ length: sides }, (_, side) => {
      const angle = (side / sides + (ring % 2) / sides / 2) * Math.PI * 2;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      // Wide at the foot, then slim, with every other knob standing out.
      const wide = size * lerp(0.6, 1, elder) * (0.036 + 0.026 * (1 - up) ** 2) * lerp(0.82, 1.22, random());
      return shape.vertex([x * wide, lerp(-0.03, trunk, up), z * wide], [x, 0.25, z], mix(BARK, DRY.leaf, random() * 0.45));
    });
    below.forEach((corner, i) => {
      const next = (i + 1) % sides;
      shape.triangle(corner, row[i]!, below[next]!);
      shape.triangle(below[next]!, row[i]!, row[next]!);
    });
    below = row;
  }
}

/** A point on the rachis, with the directions a leaflet needs there. */
interface Joint {
  at: Vec3;
  forward: Vec3;
  side: Vec3;
  up: Vec3;
}

function addFrond(
  shape: ShapeBuilder,
  random: () => number,
  index: number,
  habit: Habit,
  growth: number,
  earthy: Vec3,
  green: FrondColors,
): void {
  const vary = (from: number, to: number) => lerp(from, to, random());
  const first = index < FIRST_FRONDS;
  const rank = newness(index, habit);
  const { elder } = habit;
  const late = index - habit.fronds;
  /** How far a first frond has withered. The oldest goes first. */
  const dry = first ? ease(index * 0.1, 0.45 + index * 0.1, elder) : 0;
  const colors = dry > 0 ? { deep: mix(green.deep, DRY.deep, dry), leaf: mix(green.leaf, DRY.leaf, dry), fresh: mix(green.fresh, DRY.fresh, dry) } : green;

  const born = comesAt(index, rank, random);
  const unfolding = vary(0.5, 0.62);
  // At a year the last of the late ones is still a rolled-up tip.
  const age = late < 0 ? clamp((growth - born) / unfolding) : clamp((elder - lateFrom(late)) / 0.42);
  // Golden angle, so that each new frond comes up in a gap.
  const azimuth = habit.turn + index * 2.4 + vary(-0.35, 0.35);
  const fullLength = first ? vary(0.34, 0.46) : vary(0.58, 0.75);
  const lean = habit.upright + (first ? vary(0.55, 0.85) : lerp(1.14, 1.48, rank) + vary(-0.12, 0.12)) - 0.26 * elder * (1 - rank) - 0.55 * dry;
  const droop = habit.droop * (first ? vary(0.7, 1.1) : vary(1.2, 1.9)) * lerp(1, 1.06, elder) * (1 - 0.45 * dry);
  const sway = vary(-0.5, 0.5);
  const roll = vary(-0.35, 0.35);
  const pairs = first ? 12 : 19;
  const width = vary(0.17, 0.21) * (1 - 0.25 * dry);
  const tint = habit.tint + vary(-0.15, 0.15);
  if (age <= 0) return;

  const length = fullLength * habit.size * (1 - 0.9 * (1 - age) ** 2) * ease(0, 0.3, age);
  const settled = ease(0.2, 1, age);
  /** The frond is open below this point and still rolled up above it. */
  const open = lerp(0.3, 1.3, ease(0.15, 0.9, age));

  const joint = (s: number, at: Vec3): Joint => {
    const rolled = s > open ? 4.8 * Math.log((1.12 - open) / (1.12 - s)) : 0;
    const pitch = lerp(1.45, lean, settled) - droop * settled * s ** 2 + rolled;
    const heading = azimuth + sway * s * s;
    const [cp, sp, ch, sh] = [Math.cos(pitch), Math.sin(pitch), Math.cos(heading), Math.sin(heading)];
    const twist = roll * s;
    const [ct, st] = [Math.cos(twist), Math.sin(twist)];
    const up: Vec3 = [-sp * ch, cp, -sp * sh];
    const side: Vec3 = [-sh, 0, ch];
    return {
      at,
      forward: [cp * ch, sp, cp * sh],
      side: along([0, 0, 0], side, ct, up, st, up, 0),
      up: along([0, 0, 0], up, ct, side, -st, side, 0),
    };
  };

  // Shorter steps towards the tip, where the roll is tightest.
  const place = (step: number) => 1 - (1 - step / RACHIS_STEPS) ** 1.5;
  const joints = [joint(0, [Math.cos(azimuth) * 0.012 * habit.size, habit.trunk - 0.02, Math.sin(azimuth) * 0.012 * habit.size])];
  for (let step = 1; step <= RACHIS_STEPS; step++) {
    const from = joints[step - 1]!;
    const middle = joint((place(step - 1) + place(step)) / 2, from.at);
    const stride = length * (place(step) - place(step - 1));
    joints.push(joint(place(step), along(from.at, middle.forward, stride, middle.up, 0, middle.up, 0)));
  }

  const leafColor = (s: number) =>
    mix(
      mix(colors.deep, colors.leaf, clamp(0.15 + s * 0.8 + tint)),
      colors.fresh,
      clamp(0.85 * (1 - settled) + 0.4 * s ** 3 + tint),
    );

  let ring: number[] = [];
  joints.forEach(({ at, side, up }, step) => {
    const s = place(step);
    // Rolled-up tips are plump, and slim down as they open.
    const plump = 0.045 * ease(open - 0.25, open + 0.15, s) * (1.05 - s) * (1 - ease(0.4, 1, open));
    const thick = length * (lerp(0.013, 0.003, s) + plump);
    const color = mix(earthy, leafColor(s), ease(0, 0.35, s));
    const next = [0, 1, 2].map((corner) => {
      const angle = Math.PI / 2 + (corner * Math.PI * 2) / 3;
      const out = along([0, 0, 0], side, Math.cos(angle), up, Math.sin(angle), up, 0);
      return shape.vertex(along(at, out, thick, up, 0, up, 0), out, color);
    });
    ring.forEach((corner, i) => {
      const j = (i + 1) % 3;
      shape.triangle(corner, next[j]!, ring[j]!);
      shape.triangle(corner, next[i]!, next[j]!);
    });
    ring = next;
  });

  for (let pair = 0; pair < pairs; pair++) {
    const s = lerp(STALK, 0.985, (pair + 0.5) / pairs);
    const step = (1 - (1 - s) ** (1 / 1.5)) * RACHIS_STEPS;
    const below = joints[Math.floor(step)]!;
    const above = joints[Math.floor(step) + 1]!;
    const between = step % 1;
    const at: Vec3 = [
      lerp(below.at[0], above.at[0], between),
      lerp(below.at[1], above.at[1], between),
      lerp(below.at[2], above.at[2], between),
    ];
    const { forward, side, up } = joint(s, at);
    const t = (s - STALK) / (1 - STALK);
    // Widest a third of the way up, then a long taper to the tip.
    const outline = Math.min(1, 0.45 + t * 2.2) * (1 - t) ** 0.75 + 0.06;
    const unrolled = 1 - ease(open - 0.3, open, s);
    const reach = length * width * 1.25 * outline * lerp(0.1, 1, unrolled);
    const breadth = ((length * (1 - STALK)) / pairs) * 0.62 * lerp(0.6, 1, unrolled) * lerp(1, 0.6, t);
    for (const hand of [-1, 1]) {
      const long = reach * vary(0.9, 1.1);
      const sweep = lerp(0.25, 0.85, t) + vary(-0.1, 0.1);
      const lift = lerp(0.9, 0.18, unrolled) + vary(-0.1, 0.1);
      shape.leaf(at, () =>
        addLeaflet(shape, at, { at, forward, side, up }, hand, long, breadth, sweep, lift, leafColor(s), colors),
      );
    }
  }
}

function addLeaflet(
  shape: ShapeBuilder,
  at: Vec3,
  { forward, side, up }: Joint,
  hand: number,
  long: number,
  breadth: number,
  sweep: number,
  lift: number,
  color: Vec3,
  { deep, fresh }: FrondColors,
): void {
  const [c, s] = [Math.cos(sweep), Math.sin(sweep)];
  const out = along([0, 0, 0], side, hand * c, forward, s, up, lift);
  const across = along([0, 0, 0], forward, c, side, -hand * s, up, 0);
  // Leaning the normals towards the sky and apart shades each leaflet as one soft, rounded pad.
  // Upright ones get level normals instead: their backs show too, and would else face the ground.
  const soft: Vec3 = [up[0] * 0.6, 1.1 * ease(0.35, 0.95, up[1]), up[2] * 0.6];
  const point = (t: number, wide: number, light: number) =>
    shape.vertex(
      along(at, out, long * t, across, breadth * wide, up, -long * 0.45 * t * t),
      along(soft, across, wide * 0.5, out, t * 0.4, up, 0),
      mix(color, light > 0 ? fresh : deep, Math.abs(light)),
    );
  const base = point(0, 0, -0.45);
  let [left, right] = [point(0.1, hand * 0.8, -0.25), point(0.1, hand * -0.8, -0.25)];
  shape.triangle(base, right, left);
  for (const [t, wide, light] of [[0.45, 1, -0.05], [0.8, 0.66, 0.12]] as const) {
    const [nextLeft, nextRight] = [point(t, hand * wide, light), point(t, hand * -wide, light)];
    shape.triangle(left, right, nextLeft);
    shape.triangle(right, nextRight, nextLeft);
    [left, right] = [nextLeft, nextRight];
  }
  shape.triangle(left, right, point(1, 0, 0.3));
}
