import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, between, clamp, ease, GOLDEN, lathe, lerp } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/broadleaf";

export default {
  label: "Bromeliad",
  group: "ferns and leaves",
  turns: "evergreen",
  foot: 0.06,
  rustle: { brushes: 5, spread: 0.2, frequency: 2100, fade: 0.04, level: 0.13 },
  grow: bromeliad,
} satisfies Species;

const ROWS = [0, 0.1, 0.22, 0.36, 0.5, 0.64, 0.77, 0.88, 0.95, 1] as const;
const ACROSS = [-1, -0.55, 0, 0.55, 1] as const;

const PALE = linear("#a9b57a");
const DEEP = linear("#3d5f3a");
const LEAF = linear("#6a8f4a");
const FRESH = linear("#a3b965");
const WATER = linear("#2a2f26");
/** What the heart of the plant flushes with, from one seed to the next. */
const FLUSHES = ["#a93f52", "#bb6079", "#b2553f"].map(linear);

interface Habit {
  leaves: number;
  turn: number;
  size: number;
  /** How far the oldest leaves lie down, as an angle above level. */
  low: number;
  width: number;
  tint: number;
  flush: Vec3;
  /** How clearly pale bands cross the leaves. */
  bands: number;
}

function bromeliad(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const flush = whole() * (FLUSHES.length - 1);
  const habit: Habit = {
    leaves: 25 + Math.floor(whole() * 7),
    turn: whole() * Math.PI * 2,
    size: between(whole, 0.88, 1.08),
    low: between(whole, 0.5, 0.85),
    width: between(whole, 0.85, 1.15),
    tint: between(whole, -0.2, 0.2),
    flush: mix(FLUSHES[Math.floor(flush)]!, FLUSHES[Math.ceil(flush)]!, flush % 1),
    bands: whole() * 0.3,
  };
  // Dark water at the bottom of the cup, which also hides the ground between the newest leaves.
  const wide = 0.017 * lerp(0.7, 1, growth);
  lathe(shape, [0, -0.02, 0], [[wide * 0.7, 0], [wide * 0.8, 0.045], [0, 0.046]], { sides: 7, color: (t) => mix(PALE, WATER, t === 0 ? 0.3 : 1) });
  for (let i = 0; i < habit.leaves; i++) {
    addLeaf(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  }
  return shape.build();
}

function addLeaf(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  /** 0 for the oldest leaf, outermost, and 1 for the newest in the middle. */
  const rank = i / (habit.leaves - 1);
  // A third of them are there from the start. The others come up in the cup, and push the old ones down.
  const born = lerp(-0.75, 0.72, rank);
  const age = clamp((growth - born) / 0.75);
  if (age <= 0) return;

  const heading = habit.turn + i * GOLDEN + between(random, -0.12, 0.12);
  const full = habit.size * lerp(0.36, 0.17, ease(0.45, 1, rank)) * lerp(0.75, 1, ease(0, 0.3, rank)) * between(random, 0.92, 1.08);
  const length = full * ease(-0.12, 0.85, age) * lerp(0.62, 1, growth);
  const lying = ease(0, 1, clamp((growth - born) / 1.75));
  const pitch = lerp(1.62, habit.low, lying) + between(random, -0.06, 0.06);
  const width = 0.036 * habit.width * lerp(0.5, 1, ease(0, 0.6, age)) * lerp(0.7, 1, growth) * lerp(1, 0.8, rank);
  const at: Vec3 = [Math.cos(heading) * 0.016, lerp(-0.012, 0.012, rank * growth), Math.sin(heading) * 0.016];
  const bent = sheet({
    at,
    forward: [Math.cos(pitch) * Math.cos(heading), Math.sin(pitch), Math.cos(pitch) * Math.sin(heading)],
    up: [-Math.sin(pitch) * Math.cos(heading), Math.cos(pitch), -Math.sin(pitch) * Math.sin(heading)],
    curl: (lerp(-0.2, 1.15, lying) * between(random, 0.75, 1.2)) / length,
    // A gutter that leads the rain into the cup.
    roll: 0.75 / width,
  });

  const flushed = ease(0.3, 0.95, growth) * ease(0.42, 0.85, rank);
  const tint = habit.tint + between(random, -0.15, 0.15);
  const green = mix(mix(DEEP, LEAF, 0.6 + tint), FRESH, 0.6 * (1 - ease(0.1, 0.7, age)));
  shape.leaf(at, () => {
    const rows = ROWS.map((t, r) =>
      ACROSS.map((across) => {
        // Broad where it clasps its neighbours, then even, and rounded off to a short point.
        const half = width * lerp(1.15, 0.9, ease(0, 0.4, t)) * (1 - clamp((t - 0.62) / 0.38) ** 2.6);
        const spot = bent(across * half, t * length);
        const base = mix(PALE, green, ease(0.02, 0.4, t));
        const edge = Math.abs(across) === 1 ? 0.35 : 0;
        const plain = mix(mix(base, DEEP, edge), PALE, r % 2 ? habit.bands : 0);
        // Green stays at the ends of half-flushed leaves, and old leaves keep a painted tip.
        const red = Math.max(flushed * (1 - 0.55 * ease(0.45, 1, t) * (1 - ease(0.7, 1, rank))), 0.55 * ease(0.93, 1, t));
        const shade = 0.62 + 0.38 * ease(0, 0.35, t);
        const color = mix(plain, habit.flush, red);
        return shape.vertex(spot.at, add(spot.normal, [0, 0.45, 0]), [color[0] * shade, color[1] * shade, color[2] * shade], 0.1);
      }),
    );
    shape.grid(rows.flat(), ACROSS.length);
  });
}
