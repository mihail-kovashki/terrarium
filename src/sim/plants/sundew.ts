import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, blade, clamp, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Sundew",
  group: "ferns and leaves",
  foot: 0.14,
  rustle: { brushes: 2, spread: 0.1, frequency: 2000, fade: 0.04, level: 0.07 },
  grow: sundew,
} satisfies Species;

const LEAVES = 24;
const HAIRS = 24;
/** Where a leaf has points along it: closest where the paddle is round. */
const PLACES = [0, 0.3, 0.52, 0.58, 0.67, 0.78, 0.88, 0.95, 0.985, 1];

const ROOT = linear("#5a5a34");
const GREEN = linear("#7f9a48");
const FRESH = linear("#b3bf66");
const RED = linear("#b03a3c");
const HAIR = linear("#b52f3c");
const DROP = linear("#f3d9d6");
const PETAL = linear("#f0dfe2");
const BUD = linear("#8f9a5a");
const HEART = linear("#d9c46a");

/** A flat rosette. New leaves open in the middle and are pushed outwards as younger ones follow. */
function sundew(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const size = between(whole, 0.88, 1.12);
  const red = between(whole, 0.3, 0.85);
  for (let i = 0; i < LEAVES; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const rank = i / (LEAVES - 1);
    const born = lerp(-0.75, 0.62, rank) + between(random, -0.03, 0.03);
    const age = clamp((growth - born) / 0.85);
    if (age <= 0) continue;
    addLeaf(shape, random, age, turn + i * GOLDEN + between(random, -0.15, 0.15), {
      long: lerp(0.17, 0.235, ease(0, 0.4, rank)) * lerp(1, 0.72, ease(0.4, 0.9, rank)) * between(random, 0.82, 1.12) * size * lerp(0.8, 1, growth),
      red: clamp(red + between(random, -0.15, 0.15)),
    });
  }
  const stalks = whole() < 0.4 ? 2 : 1;
  for (let i = 0; i < stalks; i++) addFlowers(shape, createRandom(deriveSeed(seed, 100 + i)), growth, turn + 1 + i * 2.2, size * (1 - i * 0.2));
  return shape.build();
}

function addLeaf(shape: ShapeBuilder, random: Random, age: number, around: number, { long, red }: { long: number; red: number }): void {
  const grown = ease(-0.05, 0.75, age) - ease(-0.05, 0.75, 0) * (1 - age);
  const length = long * grown;
  // Young leaves stand up in the middle, and old ones lie on the ground.
  const pitch = lerp(1.35, between(random, -0.05, 0.15), ease(0, 0.7, age));
  const start: Vec3 = [Math.cos(around) * 0.005, 0.002, Math.sin(around) * 0.005];
  const steps = 9;
  const path = bend(start, steps, length, () => around, (t) => pitch + 0.3 * Math.sin(t * 3.4) - 0.08);
  const place = (t: number): Vec3 => {
    const at = Math.min(t, 0.9999) * steps;
    const [from, to] = [path[Math.floor(at)]!, path[Math.floor(at) + 1]!];
    return add(from, scale(subtract(to, from), at % 1));
  };
  const paddle = long * between(random, 0.17, 0.205) * grown;
  const width = (t: number) => {
    // A narrow stalk, then a round paddle.
    const p = clamp((t - 0.52) / 0.48);
    return Math.max(paddle * 0.24 * Math.min(1, 1.5 - t * 0.6) * (1 - p), paddle * Math.sqrt(Math.max(1 - (2 * p - 1) ** 2, 0)) * ease(0, 0.06, p));
  };
  const flush = red * ease(0.1, 0.8, age);
  shape.leaf(start, () => {
    blade(shape, PLACES.map(place), {
      width: (i) => width(PLACES[Math.round(i * (PLACES.length - 1))]!),
      fold: 0.22,
      soften: [0, 0.8, 0],
      color: (i, edge) => {
        const t = PLACES[Math.round(i * (PLACES.length - 1))]!;
        const green = mix(mix(ROOT, GREEN, t * 3), FRESH, (1 - age) * 0.5 + 0.3 * t);
        return mix(green, RED, flush * ease(0.45, 0.75, t) * lerp(0.35, 1, Math.max(Math.abs(edge), ease(0.9, 1, t))));
      },
    });

    // Every hair is a sliver with a drop of dew at its end. Those at the edge are the longest.
    const spread = ease(0.1, 0.6, age);
    for (let h = 0; h < HAIRS; h++) {
      const angle = h * GOLDEN + between(random, -0.2, 0.2);
      const reach = Math.sqrt((h + 0.6) / HAIRS);
      const t = 0.76 + 0.225 * Math.cos(angle) * reach;
      const forward = unit(subtract(place(t + 0.05), place(t - 0.05)));
      const side = sideOf(forward);
      const up = cross(side, forward);
      const across = Math.sin(angle) * reach;
      const foot = along(along(place(t), side, across * paddle * 0.95), up, Math.abs(across) * paddle * 0.2);
      const outward = add(scale(side, Math.sin(angle)), scale(forward, Math.cos(angle)));
      const way = unit(along(scale(up, lerp(1, 0.45, reach) + (1 - spread)), outward, reach * 1.1 * spread));
      const tall = paddle * lerp(0.42, 0.75, reach ** 2) * between(random, 0.8, 1.15);
      addHair(shape, foot, way, side, tall, paddle * 0.05);
    }
  });
}

function addHair(shape: ShapeBuilder, foot: Vec3, way: Vec3, side: Vec3, tall: number, wide: number): void {
  const tip = along(foot, way, tall);
  const face = cross(side, way);
  // It gives off a little light, because sun shines through something this thin.
  const lit = add(face, [0, 1.2, 0]);
  shape.triangle(
    shape.vertex(along(foot, side, -wide * 0.55), lit, HAIR, 0.3),
    shape.vertex(along(foot, side, wide * 0.55), lit, HAIR, 0.3),
    shape.vertex(tip, lit, HAIR, 0.3),
  );
  // A four-sided drop, a little brighter than the light on it, so that it glistens.
  const across = sideOf(way, side);
  const other = cross(across, way);
  const corners = ([[0, 1.5], [0, -0.6], [1, -0.6], [2, -0.6]] as const).map(([turn, rise], i): Vec3 => {
    const angle = (turn / 3) * Math.PI * 2;
    return i === 0 ? along(tip, way, wide * rise) : along(along(along(tip, across, Math.cos(angle) * wide), other, Math.sin(angle) * wide), way, wide * rise);
  });
  const points = corners.map((corner) => shape.vertex(corner, add(subtract(corner, tip), [0, wide, 0]), DROP, 0.35));
  const [top, a, b, c] = points as [number, number, number, number];
  shape.triangle(top, b, a);
  shape.triangle(top, c, b);
  shape.triangle(top, a, c);
  shape.triangle(a, b, c);
}

/** A thin stalk that uncurls late, with its flowers along one side opening from the bottom up. */
function addFlowers(shape: ShapeBuilder, random: Random, growth: number, around: number, size: number): void {
  const age = ease(0.55, 1, growth);
  if (age <= 0) return;
  const tall = between(random, 0.34, 0.44) * size * age;
  const curl = lerp(3.4, between(random, 0.7, 1.2), age);
  const steps = 14;
  const start: Vec3 = [Math.cos(around) * 0.02, -0.01, Math.sin(around) * 0.02];
  const path = bend(start, steps, tall, () => around, (t) => 1.45 - curl * ease(0.55, 1.05, t));
  shape.leaf(start, () => {
    tube(shape, path, {
      sides: 4,
      radius: (t) => lerp(0.004, 0.0021, t) * lerp(0.4, 1, age),
      color: (t) => mix(RED, BUD, t * 0.9),
    });
    const flowers = 7;
    for (let f = 0; f < flowers; f++) {
      const along_ = f / (flowers - 1);
      const at = path[Math.round(lerp(8, steps, along_))]!;
      const open = ease(0.45 + along_ * 0.35, 0.75 + along_ * 0.35, age);
      const out = around + Math.PI / 2 + (f % 2 ? 0.5 : -0.5);
      const up = unit([Math.cos(out) * 0.45, 1, Math.sin(out) * 0.45]);
      const bud = lerp(0.0095, 0.006, along_) * age * size;
      const base = along(at, up, bud * 0.4);
      lathe(shape, base, [[0, 0], [bud * 0.8, bud * 0.7], [bud * 0.7, bud * 1.5], [0, bud * 2.1]], {
        sides: 5,
        up,
        color: (t) => mix(BUD, open > 0 ? HEART : PETAL, t * lerp(0.4, 1, open)),
      });
      if (open <= 0) continue;
      const right = sideOf(up);
      const front = cross(right, up);
      for (let p = 0; p < 5; p++) {
        const angle = (p / 5) * Math.PI * 2;
        const outward = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
        const long = 0.026 * open * size;
        const petal = [0, 0.5, 1].map((t) => along(along(along(base, up, bud), outward, long * t), up, long * (0.75 * t - 0.3 * t * t)));
        blade(shape, petal, {
          side: cross(outward, up),
          width: (t) => long * (t < 0.2 ? 0.15 : 0.42),
          soften: up,
          glow: 0.3,
          color: (t) => mix(HEART, PETAL, 0.4 + t),
        });
      }
    }
  });
}
