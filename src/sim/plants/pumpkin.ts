import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, clamp, cross, dot, ease, GOLDEN, lathe, lerp, scale, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/sheet";
import { strand } from "../shapes/strand";
import type { Species } from "../species";

export default {
  label: "Pumpkin",
  group: "ground cover",
  foot: 0.12,
  clings: "rooted",
  rustle: { brushes: 6, spread: 0.36, frequency: 1500, fade: 0.05, level: 0.13 },
  grow: pumpkin,
} satisfies Species;

const STEM = linear("#7f9458");
const NEW_STEM = linear("#a5b873");
const DEEP = linear("#3b5c3b");
const LEAF = linear("#5d834c");
const VEIN = linear("#a9bd80");
const FRESH = linear("#9ab466");
const PETAL = linear("#e9ad3a");
const PETAL_TIP = linear("#f4cf6a");
const THROAT = linear("#c9922f");
const UNRIPE = linear("#6f8a4a");
const ORANGE = linear("#d08045");
const GROOVE = linear("#9a5530");
const GLINT = linear("#e2a465");
const CORK = linear("#8f8a58");

const STEPS = 14;
/** Along a vine, from one leaf to the next. */
const NODE = 0.062;
/** How far behind the tip a leaf is fully open. */
const OPENING = 0.2;

/** A fruit beside a vine, with the room it will need. */
interface Fruit {
  /** Its stalk joins the vine here. */
  joint: Vec3;
  /** Where it will lie. */
  at: Vec3;
  radius: number;
  /** The growth at which it starts to swell. */
  sets: number;
}

/** Vines along the ground under a storey of big leaves. A yellow flower or two comes first, then the fruit. */
function pumpkin(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const vines = 3 + Math.floor(whole() * 2);
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.9, 1.08);
  const tint = between(whole, -0.15, 0.15);
  const fruits = whole() < 0.6 ? 2 : 1;

  const paths = Array.from({ length: vines }, (_, i) => {
    const random = createRandom(deriveSeed(seed, i + 1));
    const heading = turn + (i / vines) * Math.PI * 2 + between(random, -0.25, 0.25);
    const curl = between(random, 0.7, 1.3) * (random() < 0.5 ? -1 : 1);
    const reach = size * between(random, 0.32, 0.42);
    const phase = random() * Math.PI * 2;
    const path = bend([0, 0.012, 0], STEPS, reach, (t) => heading + curl * t + 0.45 * Math.sin(t * 7 + phase), (t) => 0.12 * Math.sin(t * 9 + phase));
    return { heading, reach, path: path.map(([x, y, z]): Vec3 => [x, Math.max(y, 0.008), z]) };
  });

  const garden: Fruit[] = paths.slice(0, fruits).map(({ path, heading, reach }, i) => {
    const random = createRandom(deriveSeed(seed, 50 + i));
    const radius = size * (i ? between(random, 0.062, 0.082) : between(random, 0.105, 0.128));
    const on = pointOn(path, reach, reach * 0.55);
    const hand = random() < 0.5 ? -1 : 1;
    const out = heading + (hand * Math.PI) / 2;
    return { joint: on, at: along([on[0], 0, on[2]], [Math.cos(out), 0, Math.sin(out)], radius * 0.95), radius, sets: 0.52 + i * 0.1 };
  });

  for (let i = 0; i < 4; i++) {
    const random = createRandom(deriveSeed(seed, 70 + i));
    const heading = turn + 0.8 + i * GOLDEN;
    const open = ease(-0.5 + i * 0.16, 0.25 + i * 0.16, growth);
    addLeaf(shape, random, [Math.cos(heading) * 0.012, 0, Math.sin(heading) * 0.012], heading, size * lerp(0.75, 1.05, growth), open, tint, garden);
  }

  paths.forEach(({ path, reach }, i) => {
    const starts = i * 0.07 - 0.12;
    const length = reach * lerp(0.12, 1, ease(starts - 0.25, 0.92, growth));
    const steps = path.map((_, step) => pointOn(path, reach, Math.min((step / STEPS) * reach, length)));
    // Everything past the tip waits there with no size, so that nothing pops in.
    tube(shape, distinct(steps), {
      sides: 5,
      radius: (t) => 0.0078 * size * lerp(0.5, 1, growth) * (1 - t * 0.75),
      color: (t) => mix(STEM, NEW_STEM, t),
    });
    let hand = i % 2 ? 1 : -1;
    for (let n = 0; 0.05 + n * NODE < reach - 0.01; n++) {
      const random = createRandom(deriveSeed(seed, 100 + i * 40 + n));
      const node = 0.05 + n * NODE;
      const open = ease(0, OPENING, length - node);
      hand = -hand;
      const at = pointOn(path, reach, node);
      const ahead = subtract(pointOn(path, reach, node + 0.02), at);
      const heading = Math.atan2(ahead[2], ahead[0]);
      addLeaf(shape, random, at, heading + hand * between(random, 0.7, 1.3), size * lerp(1, 0.75, node / reach), open, tint, garden);
      if (n % 3 === 1) addTendril(shape, random, at, heading - hand * 0.9, open * size);
      if (n === 2 + (i % 2) || n === 5) {
        const blooms = ease(0.56 + n * 0.03, 0.82 + n * 0.03, growth) * open;
        addFlower(shape, random, at, heading - hand * between(random, 0.6, 1.2), size, blooms, garden);
      }
    }
  });

  garden.forEach((fruit, i) => {
    const swell = ease(fruit.sets, 1, growth);
    if (swell > 0) addFruit(shape, createRandom(deriveSeed(seed, 60 + i)), fruit, swell);
  });
  return shape.build();
}

function pointOn(path: readonly Vec3[], reach: number, distance: number): Vec3 {
  const at = clamp((distance / reach) * STEPS, 0, STEPS - 1e-6);
  const from = path[Math.floor(at)]!;
  return along(from, subtract(path[Math.floor(at) + 1]!, from), at % 1);
}

/** Without points that lie on the one before, which have no direction. */
const distinct = (path: readonly Vec3[]): Vec3[] =>
  path.filter((at, i) => i === 0 || Math.hypot(...subtract(at, path[i - 1]!)) > 1e-6);

const RINGS = [0.004, 0.5, 1];
const COLUMNS = 20;

/** A rough leaf with five shallow lobes, held up like a parasol on a hollow stalk. */
function addLeaf(shape: ShapeBuilder, random: Random, foot: Vec3, heading: number, size: number, open: number, tint: number, garden: readonly Fruit[]): void {
  const radius = size * between(random, 0.074, 0.1) * open;
  const tall = size * between(random, 0.055, 0.125) * open;
  const far = size * between(random, 0.03, 0.055) * open;
  const shade = tint + between(random, -0.2, 0.2);
  const phase = random() * Math.PI * 2;
  const tilt = between(random, 0.1, 0.4);
  if (open <= 0) return;
  const out: Vec3 = [Math.cos(heading), 0, Math.sin(heading)];
  const top = add(foot, [out[0] * far, tall, out[2] * far]);
  // Leaves make room for the fruit from the start, and so never grow through it.
  if (garden.some(({ at, radius: r }) => Math.hypot(top[0] - at[0], top[2] - at[2]) < r * 1.05)) return;
  const axis = unit(add([0, 1, 0], scale(out, tilt)));
  const right = unit(along(out, axis, -dot(out, axis)));
  const front = cross(right, axis);
  // A new leaf is folded up like an umbrella.
  const folded = 1 - ease(0.2, 0.9, open);
  const rows = RINGS.map((ring) =>
    Array.from({ length: COLUMNS + 1 }, (_, c): Vec3 => {
      const angle = (c / COLUMNS) * Math.PI * 2;
      const back = Math.abs(Math.PI - angle);
      const edge = (0.76 + 0.24 * Math.sqrt(Math.abs(Math.cos(angle * 2.5)))) * (1 - 0.6 * Math.exp(-(back ** 2) / 0.14));
      // Rounded lobes that meet in a corner, and the stalk's notch behind.
      const reach = radius * ring * lerp(1, edge, ring);
      const lift = radius * (0.22 * ring - 0.3 * ring ** 2.5 + 0.09 * ring ** 2 * Math.sin(angle * 5 + phase) + folded * 0.9 * ring);
      const level = along(scale(right, Math.cos(angle)), front, Math.sin(angle));
      return along(along(top, level, reach * (1 - folded * 0.5)), axis, lift);
    }),
  );
  shape.leaf(foot, () => {
    tube(shape, [foot, along(add(foot, scale(subtract(top, foot), 0.5)), out, -far * 0.12), top], {
      sides: 4,
      radius: (t) => lerp(0.0048, 0.0032, t) * size * lerp(0.4, 1, open),
      color: (t) => mix(STEM, NEW_STEM, 0.3 + t * 0.5),
    });
    sheet(shape, rows, {
      closed: true,
      soften: [0, 0.6, 0],
      glow: 0.06,
      color: (ring, c) => {
        const vein = c % 4 === 0;
        const green = mix(mix(DEEP, LEAF, 0.35 + shade + ring * 0.25), FRESH, folded * 0.8 + (ring === 2 ? 0.18 : 0));
        return mix(green, VEIN, ring === 0 ? 0.8 : vein ? 0.5 - ring * 0.12 : 0);
      },
    });
  });
}

function addTendril(shape: ShapeBuilder, random: Random, foot: Vec3, heading: number, size: number): void {
  if (size <= 0) return;
  const winds = between(random, 5, 9) * (random() < 0.5 ? -1 : 1);
  const path = bend(foot, 9, 0.12 * size, (t) => heading + winds * t * t, (t) => 0.75 - t * 0.5);
  shape.leaf(foot, () => strand(shape, path, { width: (t) => 0.0018 * (1 - t * 0.5), color: () => NEW_STEM, soften: [0, 1, 0] }));
}

/** A wide yellow trumpet with five pointed lobes. */
function addFlower(shape: ShapeBuilder, random: Random, foot: Vec3, heading: number, size: number, open: number, garden: readonly Fruit[]): void {
  const tall = size * between(random, 0.12, 0.16) * open;
  const tilt = between(random, 0.25, 0.6);
  const radius = size * between(random, 0.05, 0.062) * open;
  if (open <= 0) return;
  const out: Vec3 = [Math.cos(heading), 0, Math.sin(heading)];
  const top = add(foot, [out[0] * tall * 0.3, tall, out[2] * tall * 0.3]);
  if (garden.some(({ at, radius: r }) => Math.hypot(top[0] - at[0], top[2] - at[2]) < r)) return;
  const axis = unit(add([0, 1, 0], scale(out, tilt)));
  const right = unit(along(out, axis, -dot(out, axis)));
  const front = cross(right, axis);
  const flare = ease(0.35, 1, open);
  const rows = [[0.12, 0], [0.32, 0.42], [0.62, 0.72], [1, 0.86]].map(([wide, high], ring) =>
    Array.from({ length: 16 }, (_, c): Vec3 => {
      const angle = (c / 15) * Math.PI * 2;
      const petal = ring === 3 ? (c % 3 === 0 ? 1.12 : 0.74) : 1;
      const level = along(scale(right, Math.cos(angle)), front, Math.sin(angle));
      return along(along(top, level, radius * wide! * petal * lerp(0.4, 1, flare)), axis, radius * (high! * lerp(1.5, 1, flare) - (ring === 3 && c % 3 === 0 ? 0.12 * flare : 0)));
    }),
  );
  shape.leaf(foot, () => {
    tube(shape, [foot, top], { sides: 4, radius: () => 0.0036 * size * lerp(0.4, 1, open), color: (t) => mix(STEM, NEW_STEM, t) });
    sheet(shape, rows, { closed: true, soften: [0, 0.5, 0], glow: 0.22, color: (ring) => mix(mix(THROAT, PETAL, ring * 0.7), PETAL_TIP, ring === 3 ? 0.6 : 0) });
  });
}

function addFruit(shape: ShapeBuilder, random: Random, { joint, at: place, radius }: Fruit, swell: number): void {
  // It always touches the vine, and pushes itself away from it as it swells.
  const at: Vec3 = [lerp(joint[0], place[0], swell), 0, lerp(joint[2], place[2], swell)];
  const r = radius * swell;
  const flat = between(random, 0.68, 0.84);
  const ribs = 9 + Math.floor(random() * 3);
  const turn = random() * Math.PI * 2;
  const ripe = ease(0.3, 0.85, swell);
  const warm = between(random, -0.12, 0.12);
  const lean = unit([between(random, -0.16, 0.16), 1, between(random, -0.16, 0.16)]);
  // Round, with a dimple under its stalk.
  const profile = Array.from({ length: 11 }, (_, i) => {
    const angle = lerp(-1.45, 1.75, i / 10);
    return [Math.max(0.05, Math.abs(Math.cos(angle)) ** 0.85) * r * (i === 10 ? 0.2 : 1), (flat * (Math.sin(angle) + 0.94) - (i === 10 ? 0.14 : 0)) * r] as const;
  });
  const rib = (angle: number) => Math.abs(Math.cos((angle * ribs) / 2 + turn)) ** 0.7;
  const heading = Math.atan2(joint[2] - at[2], joint[0] - at[0]);
  shape.leaf(at, () => {
    lathe(shape, at, profile, {
      sides: ribs * 4,
      up: lean,
      shape: (angle, t) => 1 - 0.13 * (1 - rib(angle)) * Math.sin(Math.PI * clamp(t * 1.1)) ** 0.4,
      color: (t, angle) => {
        const lit = rib(angle);
        const orange = mix(mix(GROOVE, ORANGE, lit * 1.1 + t * 0.2 - 0.1), GLINT, lit * ease(0.3, 0.9, t) * 0.5 + warm);
        const green = mix(DEEP, UNRIPE, lit);
        return mix(mix(green, orange, ripe * 1.2 - (1 - lit) * 0.15), CORK, t > 0.95 ? 0.6 : 0);
      },
    });
    const crown = along(at, lean, r * (flat * 1.94 - 0.16));
    const stalk = bend(crown, 4, r * 0.62, () => heading, (t) => 1.5 - t * 1.1);
    tube(shape, stalk, { sides: 5, radius: (t) => r * lerp(0.17, 0.08, Math.min(1, t * 1.6)), color: (t) => mix(CORK, STEM, t) });
  });
}
