import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, bend, between, clamp, ease, GOLDEN, lerp, scale, tube } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { sheet } from "../shapes/broadleaf";

export default {
  label: "Monstera",
  group: "ferns and leaves",
  turns: "evergreen",
  foot: 0.07,
  rustle: { brushes: 4, spread: 0.3, frequency: 1500, fade: 0.06, level: 0.14 },
  grow: monstera,
} satisfies Species;

/** Leaves already open when it is planted. They stay small and whole. */
const FIRST = 3;

const DEEP = linear("#33543a");
const LEAF = linear("#527948");
const FRESH = linear("#9dbb5c");
const VEIN = linear("#93b272");
const STALK = linear("#6b8f4c");
const EARTHY = linear("#5b5338");

type Flat = readonly [x: number, y: number];

/** Light shines through the leaves, so that they are never black from below. */
const THROUGH = 0.16;

/** One half of the heart, from the notch round to the tip, for a leaf 1 long from stalk to tip. */
const HEART: readonly Flat[] = [
  [0.06, -0.1], [0.2, -0.24], [0.38, -0.2], [0.5, -0.03], [0.55, 0.17], [0.53, 0.38], [0.44, 0.59], [0.29, 0.78], [0.12, 0.93], [0, 1.04],
];
/** The parts between two splits, on each side of the leaf. */
const LOBES = 6;
/** Places along a lobe, from the midrib to the edge. */
const OUT = [0, 0.12, 0.22, 0.34, 0.44, 0.66, 0.88, 1] as const;

function monstera(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const habit = {
    leaves: 8 + Math.floor(whole() * 3),
    turn: whole() * Math.PI * 2,
    size: between(whole, 0.84, 1) * lerp(0.75, 1, growth),
    upright: between(whole, -0.1, 0.12),
    tint: between(whole, -0.15, 0.15),
  };
  for (let i = 0; i < habit.leaves; i++) {
    addLeaf(shape, createRandom(deriveSeed(seed, i + 1)), i, habit, growth);
  }
  return shape.build();
}

interface Habit {
  leaves: number;
  turn: number;
  size: number;
  upright: number;
  tint: number;
}

function addLeaf(shape: ShapeBuilder, random: Random, i: number, habit: Habit, growth: number): void {
  const first = i < FIRST;
  /** 0 for the oldest of the later leaves, 1 for the newest. */
  const rank = clamp((i - FIRST) / (habit.leaves - FIRST - 1));
  const born = first ? -0.5 + i * 0.12 : lerp(0.0, 0.62, rank) + between(random, -0.02, 0.02);
  const age = clamp((growth - born) / between(random, 0.5, 0.6));
  if (age <= 0) return;

  const heading = habit.turn + i * GOLDEN + between(random, -0.3, 0.3);
  // Each leaf is larger than the one before it, on a longer and steeper stalk.
  const long = habit.size * (first ? between(random, 0.13, 0.16) : lerp(0.21, 0.29, rank ** 0.7) * between(random, 0.93, 1.07));
  const reach = habit.size * (first ? between(random, 0.12, 0.18) : lerp(0.26, 0.43, rank) * between(random, 0.92, 1.08));
  const up = ease(0, 0.75, age);
  const open = ease(0.3, 0.8, age);
  const size = lerp(0.35, 1, ease(0.15, 1, age)) * ease(0, 0.2, age);
  const steep = (first ? 1.05 : lerp(1.12, 1.45, rank)) + habit.upright;
  const arch = lerp(0.15, first ? 0.5 : 0.95, ease(0.2, 1, age)) * between(random, 0.85, 1.15);
  const sway = between(random, -0.35, 0.35);

  const root: Vec3 = [Math.cos(heading) * 0.018, -0.02, Math.sin(heading) * 0.018];
  const stalk = bend(root, 7, reach * up + 0.01, (t) => heading + sway * t, (t) => steep - arch * t ** 1.8);
  const thick = lerp(0.0045, 0.0075, long / 0.29) * lerp(0.6, 1, up);
  const end = stalk.at(-1)!;

  // The blade hinges at the stalk: a new one points on upwards, an old one hangs its tip.
  const facingAway = heading + sway + between(random, -0.35, 0.35);
  const dip = lerp(1.25, first ? 0 : between(random, -0.7, -0.35) + (1 - rank) * 0.3, open);
  const forward: Vec3 = [Math.cos(dip) * Math.cos(facingAway), Math.sin(dip), Math.cos(dip) * Math.sin(facingAway)];
  const tilt = between(random, -0.35, 0.35);
  const above: Vec3 = [
    -Math.sin(dip) * Math.cos(facingAway) - Math.sin(facingAway) * tilt,
    Math.cos(dip),
    -Math.sin(dip) * Math.sin(facingAway) + Math.cos(facingAway) * tilt,
  ];
  const length = long * size;
  const bent = sheet({
    at: end,
    forward,
    up: above,
    curl: (lerp(0.1, 0.75, open) * between(random, 0.7, 1.3)) / length,
    // Rolled up like a cigar until it opens.
    roll: lerp(5.5, -0.5, open) / length,
    fold: 0.16 * open,
  });

  const split = first ? 0 : ease(0, 0.35, rank + 0.12) * between(random, 0.85, 1);
  const tint = habit.tint + between(random, -0.12, 0.12) + (1 - rank) * -0.15;
  const young = 1 - ease(0.45, 1, age);
  const body = mix(mix(DEEP, LEAF, 0.6 + tint), FRESH, young * 0.75);
  const dark = mix(mix(DEEP, LEAF, 0.1 + tint), FRESH, young * 0.5);

  shape.leaf(root, () => {
    tube(shape, stalk, {
      radius: (t) => thick * lerp(1.5, 0.75, t),
      color: (t) => mix(mix(EARTHY, STALK, t * 3), body, t * 0.35),
    });
    for (const hand of [-1, 1]) {
      const depths = Array.from({ length: LOBES + 1 }, (_, edge) =>
        edge === 0 || edge === LOBES ? 0 : split * between(random, 0.75, 1) * (edge === LOBES - 1 ? 0.7 : 1),
      );
      for (let lobe = 0; lobe < LOBES; lobe++) {
        addLobe(shape, bent, length, hand, lobe, [depths[lobe]!, depths[lobe + 1]!], { body, dark });
      }
    }
    // The midrib stands out from the blade as a pale line.
    const rib = [0, 0.3, 0.6, 0.97].map((y) => bent(0, y * length));
    tube(shape, rib.map((spot) => add(spot.at, scale(spot.normal, thick * 0.1))), {
      sides: 3,
      radius: (t) => thick * lerp(0.75, 0.12, t),
      color: (t) => mix(VEIN, body, 0.15 + t * 0.4),
    });
  });
}

/** A strip of leaf along one side vein. Where it draws back from its neighbour there is a hole or a split. */
function addLobe(
  shape: ShapeBuilder,
  bent: ReturnType<typeof sheet>,
  length: number,
  hand: number,
  lobe: number,
  splits: readonly [below: number, above: number],
  { body, dark }: { body: Vec3; dark: Vec3 },
): void {
  const edges = [lobe, lobe + 0.5, lobe + 1].map((at) => vein(at / LOBES));
  const rows = [-1, 0, 1].map((across) =>
    OUT.map((out) => {
      const middle = edges[1]!(out);
      const side = edges[across + 1]!(out);
      const kept = across === 0 ? 1 : 1 - drawnBack(out, across < 0 ? splits[0] : splits[1]);
      const [x, y] = [lerp(middle[0], side[0], kept), lerp(middle[1], side[1], kept)];
      const { at, normal, forward } = bent(hand * x * length, y * length);
      // Swells a little between the veins, and leans to the light so that the leaf shades softly.
      const lit = add(add(normal, scale(forward, across * 0.3 * Math.min(1, out * 3))), [0, 0.35, 0]);
      const color = across === 0 ? mix(body, VEIN, 0.4 * (1 - out)) : mix(body, dark, 0.8 * (1 - out * 0.6));
      return shape.vertex(at, lit, color, THROUGH);
    }),
  );
  shape.grid(rows.flatMap((row) => (hand > 0 ? row : [...row].reverse())), OUT.length);
}

/** How much of its width a lobe gives up here: an oval hole near the midrib, then the split that runs to the edge. */
function drawnBack(out: number, split: number): number {
  const hole = out === OUT[2] ? 0.5 * ease(0.5, 1, split) : 0;
  const cut = ease(0.36, 0.7, out) * 0.34 + ease(0.85, 1, out) * 0.32;
  return hole + cut * split;
}

/** The curve from the midrib to the edge, for a place on the edge from 0 at the notch to 1 at the tip. */
function vein(place: number): (out: number) => Flat {
  const [ex, ey] = heart(place);
  const from = 0.9 * clamp((place - 0.2) / 0.8);
  // Leaves the midrib at a wide angle and bends towards the tip.
  const [cx, cy] = [ex * 0.55, lerp(from, ey, 0.3)];
  return (t) => {
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return [b * cx + c * ex, a * from + b * cy + c * ey];
  };
}

function heart(place: number): Flat {
  const at = place * (HEART.length - 1);
  const i = Math.min(Math.floor(at), HEART.length - 2);
  const t = at - i;
  const [p, q] = [HEART[i]!, HEART[i + 1]!];
  return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
}
