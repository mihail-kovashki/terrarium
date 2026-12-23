import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, bend, between, blade, clamp, cross, dot, ease, GOLDEN, lerp, scale, subtract, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Pitcher plant",
  group: "ferns and leaves",
  foot: 0.09,
  rustle: { brushes: 4, spread: 0.2, frequency: 1700, fade: 0.05, level: 0.12 },
  grow: pitcherPlant,
} satisfies Species;

const EARTHY = linear("#5b5236");
const GREEN = linear("#66803f");
const LIGHT = linear("#b9c27a");
const PALE = linear("#d2dda6");
const WINE = linear("#92283f");
const VEIN = linear("#7d1a38");
const THROAT = linear("#3c1a1c");
const LIP = linear("#c3c483");

const SIDES = 14;
const ROWS = 9;

/** A clump of upright trumpets. Each is a leaf rolled into a tube, with its tip as a hood over the mouth. */
function pitcherPlant(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const count = 7 + Math.floor(whole() * 4);
  const size = between(whole, 0.88, 1.1);
  /** How much of the wine red shows, from the green plants to the dark ones. */
  const red = between(whole, 0, 1);
  for (let i = 0; i < count; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    // The first ones stay short and end up on the outside.
    const born = lerp(-0.5, 0.4, i / (count - 1)) + between(random, -0.05, 0.05);
    const age = clamp((growth - born) / (1 - born));
    if (age <= 0) continue;
    const rank = i / (count - 1);
    const around = turn + i * GOLDEN + between(random, -0.3, 0.3);
    addPitcher(shape, random, age, {
      around,
      out: lerp(0.065, 0.012, rank) * size * lerp(0.55, 1, growth),
      lean: lerp(0.62, 0.08, rank ** 0.7) * between(random, 0.8, 1.2),
      length: lerp(0.3, 0.6, ease(0, 0.8, rank)) * between(random, 0.88, 1.1) * size,
      red: clamp(red + between(random, -0.1, 0.1)),
    });
  }
  // A few flat leaves without pitchers fill the foot.
  for (let i = 0; i < 9; i++) {
    const random = createRandom(deriveSeed(seed, 100 + i));
    const age = ease(-0.5 + i * 0.07, 0.6 + i * 0.05, growth);
    const around = turn + 1 + i * GOLDEN;
    const long = between(random, 0.12, 0.2) * size * lerp(0.35, 1, age);
    const start: Vec3 = [Math.cos(around) * 0.022, -0.012, Math.sin(around) * 0.022];
    const path = bend(start, 5, long, () => around, (t) => 1.1 - t * 0.9);
    shape.leaf(start, () =>
      blade(shape, path, {
        width: (t) => long * 0.075 * Math.min(1, 0.45 + t * 1.6) * (1 - t ** 3),
        fold: 0.4,
        soften: [0, 0.8, 0],
        color: (t) => mix(mix(EARTHY, GREEN, t * 3), LIGHT, t * 0.7),
      }),
    );
  }
  return shape.build();
}

interface Habit {
  around: number;
  out: number;
  lean: number;
  length: number;
  red: number;
}

function addPitcher(shape: ShapeBuilder, random: Random, age: number, { around, out, lean, length, red }: Habit): void {
  // It comes up as a thin closed spear, then fills out, and its hood lifts last.
  const tall = length * (ease(-0.25, 1.05, age) - ease(-0.25, 1.05, 0) * (1 - age));
  const full = ease(0.05, 0.9, age);
  const lifted = ease(0.3, 1, age);
  const heading = around + between(random, -0.35, 0.35);
  const mouth = (0.022 + length * 0.036) * between(random, 0.9, 1.12) * lerp(0.35, 1, full) * Math.min(1, tall / length / 0.3);
  const stalk = mouth * 0.2;
  const curve = between(random, 0.5, 0.75);
  const path = bend(
    [Math.cos(around) * out, -0.015, Math.sin(around) * out],
    ROWS,
    tall + 0.015,
    () => heading,
    (t) => Math.PI / 2 - lean * lerp(1.25, curve, t),
  );
  // The mouths look every way, but more of them outwards.
  const faces = heading + between(random, -1.5, 1.5);
  const front: Vec3 = [Math.cos(faces), 0, Math.sin(faces)];
  const width = (t: number) => lerp(stalk, mouth, t ** 1.7) * (1 + 0.06 * ease(0.6, 0.8, t) - 0.12 * ease(0.8, 0.93, t) + 0.2 * ease(0.9, 1, t));

  const skin = (t: number, side: number): Vec3 => {
    const green = mix(mix(EARTHY, GREEN, ease(0, 0.2, t)), LIGHT, ease(0.25, 0.75, t));
    // Pale above, so that the veins stand out, or flushed with red all over.
    const above = mix(green, mix(PALE, WINE, ease(0.35, 0.95, red)), ease(0.5, 0.95, t) * 0.9);
    return side % 2 ? mix(above, VEIN, ease(0.45, 0.9, t) * lerp(0.45, 0.85, red)) : above;
  };

  shape.leaf(path[0]!, () => {
    let below: number[] = [];
    let last = { at: path[0]!, back: front, side: front, forward: front };
    path.forEach((at, i) => {
      const t = i / ROWS;
      const forward = unit(subtract(path[Math.min(i + 1, ROWS)]!, path[Math.max(i - 1, 0)]!));
      const back = unit(along(scale(front, -1), forward, dot(front, forward)));
      const side = cross(back, forward);
      last = { at, back, side, forward };
      const swell = (width(Math.min(t + 0.05, 1)) - width(Math.max(t - 0.05, 0))) / (0.1 * tall);
      const ring = Array.from({ length: SIDES }, (_, s) => {
        const angle = (s / SIDES) * Math.PI * 2;
        const outward = add(scale(back, Math.cos(angle)), scale(side, Math.sin(angle)));
        return shape.vertex(rim(at, outward, forward, width(t), Math.cos(angle) * ease(0.75, 1, t)), along(outward, forward, -swell), skin(t, s));
      });
      join(shape, below, ring);
      below = ring;
    });

    const { at, back, side, forward } = last;
    const circle = (r: number, down: number, slant: number, facing: number, color: Vec3) =>
      Array.from({ length: SIDES }, (_, s) => {
        const angle = (s / SIDES) * Math.PI * 2;
        const outward = add(scale(back, Math.cos(angle)), scale(side, Math.sin(angle)));
        const where = along(rim(at, outward, forward, mouth * r, Math.cos(angle) * slant), forward, -down * mouth);
        return shape.vertex(where, along(scale(outward, facing), forward, 0.8), color);
      });
    // A rolled lip, then the throat going down into the dark.
    const edge = mix(LIP, WINE, red * 0.6);
    const lip = circle(1.02, -0.05, 1, 1, edge);
    const inside = circle(0.86, 0.02, 1, -0.4, edge);
    const throat = circle(0.74, 1.1, 0.4, -1, mix(WINE, THROAT, 0.6));
    const deep = circle(0.05, 1.7, 0, -0.5, THROAT);
    join(shape, below, lip);
    join(shape, lip, inside);
    join(shape, inside, throat);
    join(shape, throat, deep);

    addHood(shape, random, { at: along(along(at, back, mouth * 0.9), forward, mouth * SLANT * 0.9), back, side: scale(side, -1), forward }, mouth, lifted, red);
  });
}

/** How much higher the back of the mouth is than its middle. */
const SLANT = 0.4;

const rim = (at: Vec3, outward: Vec3, forward: Vec3, radius: number, slant: number): Vec3 =>
  along(along(at, outward, radius), forward, radius * SLANT * slant);

function join(shape: ShapeBuilder, below: readonly number[], ring: readonly number[]): void {
  for (let s = 0; s < below.length; s++) {
    const next = (s + 1) % below.length;
    shape.triangle(below[s]!, ring[s]!, below[next]!);
    shape.triangle(below[next]!, ring[s]!, ring[next]!);
  }
}

/** The hood stands on the back of the mouth and arches over it, veined and a little wavy. */
function addHood(
  shape: ShapeBuilder,
  random: Random,
  { at, back, side, forward }: { at: Vec3; back: Vec3; side: Vec3; forward: Vec3 },
  mouth: number,
  lifted: number,
  red: number,
): void {
  const rows = 7;
  const columns = 9;
  const long = mouth * between(random, 2.9, 3.6) * lerp(0.75, 1, lifted);
  const wide = mouth * between(random, 1.5, 1.85) * lerp(0.7, 1, lifted);
  const over = lerp(2.3, between(random, 1.35, 1.75), lifted);
  const wave = random() * 6;
  const vertices: number[] = [];
  let spine = at;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    // Leans back a little at the neck, then over.
    const angle = lerp(-0.35, over, t ** 0.8);
    const along_ = add(scale(forward, Math.cos(angle)), scale(back, -Math.sin(angle)));
    const face = cross(side, along_);
    if (row > 0) spine = along(spine, along_, long / rows);
    const w = wide * (t < 0.5 ? lerp(0.36, 1, ease(0, 0.5, t)) : Math.sqrt(Math.max(1 - ((t - 0.5) / 0.5) ** 2.4, 0)));
    for (let column = 0; column < columns; column++) {
      const u = (column / (columns - 1)) * 2 - 1;
      const ripple = 0.1 * Math.sin(u * 5 + wave + t * 5) * Math.abs(u) * t;
      const point = along(along(spine, side, u * w), face, w * (ripple - 0.32 * u * u));
      const base = mix(mix(LIGHT, PALE, ease(0, 0.5, t)), WINE, ease(0.35, 0.95, red) * lerp(0.6, 0.95, Math.abs(u)));
      // The veins run up the hood and branch into a net.
      const vein = column % 2 ? 1 : row % 2 ? 0.35 : 0;
      const color = mix(base, VEIN, vein * lerp(0.6, 0.85, red) * lerp(1, 0.75, t));
      vertices.push(shape.vertex(point, add(along(face, side, u * 0.6), [0, 0.35, 0]), color));
    }
  }
  shape.grid(vertices, columns);
}
