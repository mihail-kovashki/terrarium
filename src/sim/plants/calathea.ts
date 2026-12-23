import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, along, bend, between, clamp, ease, GOLDEN, lerp, tube } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/broadleaf";

export default {
  label: "Prayer plant",
  group: "ferns and leaves",
  turns: "evergreen",
  foot: 0.08,
  rustle: { brushes: 5, spread: 0.26, frequency: 1900, fade: 0.045, level: 0.12 },
  grow: calathea,
} satisfies Species;

/** Dark feathers along each side of the midrib. Every one is a dark row of vertices between two pale ones. */
const FEATHERS = 5;
const ROWS = FEATHERS * 2 + 1;
/** Places across half a leaf, and how dark a feather is there. */
const ACROSS = [
  [0, 0.5],
  [0.12, 1],
  [0.5, 0.9],
  [0.82, 0.12],
  [1, 0],
] as const;

const PALE = linear("#a6bd87");
const YELLOW = linear("#aebb80");
const DARK = linear("#274a34");
const RIM = linear("#4f7a4a");
const FRESH = linear("#c9d59a");
const BACK = linear("#8f5270");
const STALK = linear("#80505a");
const EARTHY = linear("#54432f");

interface Habit {
  leaves: number;
  turn: number;
  size: number;
  slim: number;
  ground: Vec3;
  /** How strongly it is painted. */
  bold: number;
}

function calathea(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const habit: Habit = {
    leaves: 18 + Math.floor(whole() * 5),
    turn: whole() * Math.PI * 2,
    size: between(whole, 0.9, 1.1),
    slim: between(whole, 0.29, 0.37),
    ground: mix(PALE, YELLOW, whole()),
    bold: between(whole, 0.8, 1),
  };
  for (let i = 0; i < habit.leaves; i++) {
    addLeaf(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  }
  return shape.build();
}

function addLeaf(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  /** 0 for the oldest leaf, low and outermost, and 1 for the newest in the middle. */
  const rank = i / (habit.leaves - 1);
  const born = lerp(-0.62, 0.6, rank) + between(random, -0.02, 0.02);
  const age = clamp((growth - born) / 0.55);
  if (age <= 0) return;

  const heading = habit.turn + i * GOLDEN + between(random, -0.3, 0.3);
  const full = habit.size * lerp(0.17, 0.225, ease(0, 0.6, rank)) * between(random, 0.92, 1.08);
  const size = lerp(0.6, 1, growth);
  const length = full * ease(-0.1, 0.8, age) * size;
  const open = ease(0.3, 0.75, age);
  const reach = habit.size * lerp(0.08, 0.27, rank) * between(random, 0.9, 1.1) * ease(-0.1, 0.8, age) * size;
  const steep = lerp(0.95, 1.5, rank ** 0.8);
  const root: Vec3 = [Math.cos(heading) * 0.03 * (1 - rank), -0.02, Math.sin(heading) * 0.03 * (1 - rank)];
  const stalk = bend(root, 5, reach + 0.02, () => heading, (t) => steep - 0.35 * t * open);
  const thick = 0.0042 * lerp(0.6, 1, ease(0, 0.6, age));

  // The newest ones turn any way, and close the middle.
  const away = heading + between(random, -0.35, 0.35) * (rank > 0.75 ? 6 : 1);
  // The leaves of a prayer plant are held up at an angle, so that their backs show on the far side.
  const dip = lerp(1.35, lerp(0.3, 0.95, rank) + between(random, -0.15, 0.15), open);
  const tilt = between(random, -0.3, 0.3);
  const bent = sheet({
    at: stalk.at(-1)!,
    forward: [Math.cos(dip) * Math.cos(away), Math.sin(dip), Math.cos(dip) * Math.sin(away)],
    up: [
      -Math.sin(dip) * Math.cos(away) - Math.sin(away) * tilt,
      Math.cos(dip),
      -Math.sin(dip) * Math.sin(away) + Math.cos(away) * tilt,
    ],
    curl: (lerp(0, 0.85, open) * between(random, 0.7, 1.3)) / length,
    roll: lerp(8, 1.1, open) / length,
  });

  const young = 1 - ease(0.35, 0.9, age);
  const light = mix(habit.ground, FRESH, young);
  const shade = lerp(0.82, 1, rank) * between(random, 0.94, 1.04);
  const paint = habit.bold * (1 - 0.6 * young);

  /** A row of points right across the leaf, on its upper side or its back. */
  const row = (r: number, back: boolean) => {
    const t = r / (ROWS - 1);
    return [-1, 1].flatMap((hand) => {
      const places = back ? ACROSS.filter((_, i) => i % 2 === 0) : ACROSS;
      const half = places.map(([across, dark]) => {
        // The rows follow the side veins, which slant towards the tip.
        const y = t + 0.42 * across * t * (1 - t);
        const wide = habit.slim * Math.sin(Math.PI * y ** 0.88) ** 0.72;
        const { at, normal } = bent(hand * across * (t === 1 ? 0 : wide) * length, y * length);
        if (back) {
          const color = mix(BACK, STALK, across * 0.3);
          return shape.vertex(along(at, normal, -0.0025), [-normal[0], 0.35 - normal[1], -normal[2]], color, 0.16);
        }
        const feather = r % 2 === 1 ? dark * (r % 4 === 1 ? 1 : 0.8) : across === 0 ? 0.35 : 0;
        const rim = across === 1 ? 0.75 : 0;
        const color = mix(mix(light, RIM, rim), DARK, feather * paint);
        return shape.vertex(at, add(normal, [0, 0.45, 0]), [color[0] * shade, color[1] * shade, color[2] * shade], 0.08);
      });
      // The midrib belongs to both halves, and is only needed once.
      return hand < 0 ? half.reverse() : half.slice(1);
    });
  };

  shape.leaf(root, () => {
    tube(shape, stalk, {
      sides: 4,
      radius: (t) => thick * lerp(1.4, 0.8, t),
      color: (t) => mix(EARTHY, STALK, 0.3 + t),
    });
        shape.grid(Array.from({ length: ROWS }, (_, r) => row(r, false)).flat(), ACROSS.length * 2 - 1);
    // The back is one colour, so it does with half the rows and columns. Turned round, it faces the other way.
    shape.grid(Array.from({ length: FEATHERS + 1 }, (_, r) => row(r * 2, true).reverse()).flat(), ACROSS.length);
  });
}
