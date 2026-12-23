import { createRandom, deriveSeed } from "../random";
import { add, between, clamp, ease, GOLDEN, lathe, lerp, scale } from "../shapes/kit";
import { addMushroom } from "../shapes/mushroom";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Toadstools",
  group: "fungi",
  foot: 0.2,
  rustle: { brushes: 2, spread: 0.08, frequency: 700, fade: 0.07, level: 0.14 },
  grow: toadstools,
} satisfies Species;

/**
 * From the oldest to the youngest: how tall and wide each gets, how far it
 * opens, how far from the middle it stands, and when it comes up.
 */
const GROUP = [
  { height: 0.43, radius: 0.165, open: 1, out: 0.035, born: -0.42, flecks: 38, sides: 26 },
  { height: 0.25, radius: 0.115, open: 0.62, out: 0.165, born: -0.16, flecks: 28, sides: 22 },
  { height: 0.125, radius: 0.078, open: 0.28, out: 0.165, born: 0.08, flecks: 20, sides: 18 },
  { height: 0.06, radius: 0.052, open: 0, out: 0.15, born: 0.26, flecks: 14, sides: 14 },
] as const;

const CROWN = linear("#8c281c");
const RED = linear("#aa3a25");
const RIM = linear("#c0663a");
const FLECK = linear("#f0e6cc");
const FLECK_OLD = linear("#d9c59c");
const STEM = linear("#ece4cf");
const STEM_FOOT = linear("#b5a27f");
const GILL = linear("#f1ead6");
const GILL_GAP = linear("#c7ba9c");

function toadstools(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.88, 1.08);
  /** Above 0 is more orange. */
  const tint = between(whole, -0.1, 0.35);
  const count = whole() < 0.3 ? 3 : 4;
  for (let i = 0; i < count; i++) addToadstool(shape, seed, i, { turn, size, tint }, growth);
  return shape.build();
}

function addToadstool(
  shape: ShapeBuilder,
  seed: number,
  index: number,
  { turn, size, tint }: { turn: number; size: number; tint: number },
  growth: number,
): void {
  const own = deriveSeed(seed, index + 1);
  const random = createRandom(own);
  const kind = GROUP[index]!;
  const age = clamp((growth - kind.born) / (1 - kind.born));
  if (age <= 0) return;
  const around = turn + index * GOLDEN * 0.92 + between(random, -0.25, 0.25);
  const out = kind.out * between(random, 0.9, 1.1) * size;
  const full = between(random, 0.88, 1.12) * size;
  // It swells as a button first, then stretches, and opens last.
  const swollen = ease(-0.15, 0.95, age) * lerp(0.93, 1, age) - ease(-0.15, 0.95, 0) * (1 - age) * 0.93;
  const open = clamp(kind.open * between(random, 0.85, 1.05)) * ease(0.25, 0.95, age);
  const height = kind.height * full * swollen * lerp(0.4, 1, ease(0.05, 0.8, age));
  const radius = kind.radius * between(random, 0.92, 1.08) * size * swollen * lerp(0.72, 1, open);
  const thick = radius * lerp(0.5, 0.15, ease(0, 1, open) ** 0.6);
  const phase = random() * 6;
  const heading = around + between(random, -0.4, 0.4);
  const lean = between(random, 0.06, 0.2);
  const worn = random();
  const steps = 13;
  // A button that has only just come up is not yet as deep as this.
  const sunk = Math.min(0.018, radius * 0.6);
  const foot: Vec3 = [Math.cos(around) * out, -sunk, Math.sin(around) * out];
  const roll = lerp(1.95, 1.3, open);

  const spot = addMushroom(shape, {
    foot,
    heading,
    lean: [lean + 0.06, lean * 0.3],
    height: height + sunk,
    stem: {
      sides: 8,
      steps,
      // A bulb at the foot with a few rings of scales, slim below the cap.
      radius: (t) => thick * (lerp(1.12, 0.82, t) + 0.6 * Math.exp(-(((t - 0.09) / 0.13) ** 2)) + (t < 0.35 ? 0.07 * Math.cos(t * steps * Math.PI) : 0)),
      color: (t) => mix(mix(STEM_FOOT, STEM, ease(0, 0.28, t)), GILL_GAP, 0.35 * ease(0.8, 1, t)),
    },
    cap: {
      radius,
      height: radius * lerp(1.02, 0.42, open),
      roll,
      knob: lerp(0, -0.12, ease(0.8, 1, open)),
      sides: kind.sides,
      rows: 8,
      wave: (angle) => 1 + open * (0.025 * Math.sin(angle * 2 + phase) + 0.018 * Math.sin(angle * 5 + phase * 2)),
      color: (q, angle) => {
        const patchy = noise(own, Math.cos(angle) * q * 3 + 9, q * 3, Math.sin(angle) * q * 3 + 9);
        return mix(mix(CROWN, RED, clamp(q * 1.3 + patchy * 0.5 - 0.15)), RIM, clamp(ease(0.6, 1, q) * 0.7 + tint * patchy));
      },
      gills: { count: kind.sides, edge: GILL, gap: GILL_GAP },
    },
    ring: {
      at: 0.72,
      reach: thick * lerp(0.15, 1.25, ease(0.1, 0.6, open)),
      drop: thick * lerp(0.2, 1.3, ease(0.1, 0.6, open)),
      color: (t) => mix(FLECK_OLD, STEM, 0.3 + t),
    },
  });

  // Flecks are what is left of the skin that the button burst out of. They spread out as the cap grows.
  for (let i = 0; i < kind.flecks; i++) {
    const down = Math.sqrt((i + between(random, 0.2, 0.8)) / kind.flecks) * lerp(0.93, 0.98, open);
    const { at, out: up } = spot(Math.max(down, 0.04), i * GOLDEN + between(random, -0.3, 0.3));
    const wide = kind.radius * size * between(random, 0.055, 0.115) * lerp(1.15, 0.75, down) * Math.sqrt(swollen) * lerp(1, 0.85, open);
    addFleck(shape, foot, at, up, wide * swollen ** 0.5, random() * 6, mix(FLECK, FLECK_OLD, worn * 0.4 + random() * 0.35));
  }
}

function addFleck(shape: ShapeBuilder, anchor: Vec3, at: Vec3, up: Vec3, wide: number, phase: number, color: Vec3): void {
  shape.leaf(anchor, () =>
    lathe(shape, add(at, scale(up, -wide * 0.12)), [[wide, 0], [wide * 0.72, wide * 0.42], [0, wide * 0.5]], {
      sides: 5,
      up,
      shape: (angle) => 1 + 0.24 * Math.sin(angle * 2 + phase) + 0.12 * Math.sin(angle * 3 + phase * 3),
      color: (t) => mix(scale(color, 0.72), color, t * 2),
    }),
  );
}
