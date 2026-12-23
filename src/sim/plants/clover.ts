import { createRandom, deriveSeed } from "../random";
import { facet, overBall, swell } from "../shapes/flower";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lathe, lerp, scale, sideOf, subtract, tube, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Clover",
  group: "ground cover",
  foot: 0.18,
  rustle: { brushes: 5, spread: 0.22, frequency: 2500, fade: 0.036, level: 0.08 },
  grow: clover,
} satisfies Species;

const DEEP = linear("#3f5e36");
const LEAF = linear("#638048");
const FRESH = linear("#8ea467");
const MARK = linear("#b7c4a2");
const STALK = linear("#8a9a5e");
const BLUSH = linear("#9a7f62");
const FLOWER = { white: linear("#e6e3d4"), pink: linear("#c98fa9") };
const FADED = linear("#b59a80");

/** Rows across a leaflet: how far along its edges and its middle are, how wide it is, and how much of the pale mark it has. */
const ROWS = [
  { edge: 0.27, middle: 0.38, wide: 0.58, mark: 0 },
  { edge: 0.41, middle: 0.54, wide: 0.83, mark: 1 },
  { edge: 0.53, middle: 0.66, wide: 0.96, mark: 0 },
  { edge: 0.76, middle: 0.82, wide: 0.96, mark: 0 },
  { edge: 0.96, middle: 0.93, wide: 0.5, mark: 0 },
] as const;

/** A low patch of leaves on thin stalks, which spreads outwards as it grows. */
function clover(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const turn = whole() * Math.PI * 2;
  const tint = between(whole, -0.18, 0.18);
  const tall = between(whole, 0.85, 1.2);
  const wide = between(whole, 0.88, 1.1);
  const leaves = Math.round(between(whole, 48, 60));
  const flowers = Math.round(between(whole, 2.6, 6.4));
  const flower = mix(FLOWER.white, FLOWER.pink, ease(0.5, 0.8, whole()));
  const marked = between(whole, 0.45, 0.95);
  // Now and then a plant has one lucky leaf.
  const lucky = whole() < 0.12 ? 3 + Math.floor(whole() * 20) : -1;
  // Pressed out of round, as patches are.
  const oval = { towards: whole() * Math.PI, by: between(whole, 0.05, 0.22) };
  const reach = (around: number, out: number) => out * 0.155 * wide * (1 + oval.by * Math.cos(2 * (around - oval.towards)));

  for (let i = 0; i < leaves; i++) {
    const random = createRandom(deriveSeed(seed, i + 1));
    const out = Math.sqrt((i + 0.4) / leaves);
    const born = lerp(-0.75, 0.3, out) + between(random, -0.05, 0.05);
    const age = ease(born, born + 0.65, growth);
    if (age <= 0) continue;
    const around = turn + i * GOLDEN + between(random, -0.35, 0.35);
    const from = reach(around, out);
    const heading = around + between(random, -0.9, 0.9);
    const height = between(random, 0.065, 0.15) * tall * lerp(1.1, 0.72, out) * swell(age, 0.3);
    const pitch = 1.5 - out * between(random, 0.15, 0.7);
    const start: Vec3 = [Math.cos(around) * from, -0.012, Math.sin(around) * from];
    const path = bend(start, 2, height, () => heading, (t) => pitch - 0.5 * out * t);
    const lean = between(random, 0.1, 0.45);
    const up = unit([Math.cos(heading) * lean, 1, Math.sin(heading) * lean]);
    const shade = clamp(0.5 + tint + between(random, -0.35, 0.35));
    shape.leaf(start, () => {
      tube(shape, path, { sides: 3, radius: () => 0.0021 * lerp(0.5, 1, age), color: (t) => mix(DEEP, STALK, 0.2 + t * 0.8) });
      const count = i === lucky ? 4 : 3;
      const size = between(random, 0.041, 0.056) * swell(age, 0.4);
      const spin = random() * Math.PI * 2;
      // Leaflets are folded together at first, and open flat.
      const rise = lerp(1.2, between(random, 0.05, 0.3), ease(0.1, 0.8, age));
      for (let l = 0; l < count; l++) {
        addLeaflet(shape, path[2]!, up, spin + (l / count) * Math.PI * 2, rise + between(random, -0.08, 0.08), size, count === 4 ? 0.82 : 1, shade, marked);
      }
    });
  }

  for (let i = 0; i < flowers; i++) {
    const random = createRandom(deriveSeed(seed, i + 201));
    const born = between(random, 0.25, 0.45);
    const age = ease(born, born + 0.5, growth);
    if (age <= 0) continue;
    const around = turn + 2 + i * GOLDEN + between(random, -0.5, 0.5);
    const from = reach(around, between(random, 0.1, 0.75));
    const heading = around + between(random, -0.6, 0.6);
    const start: Vec3 = [Math.cos(around) * from, -0.01, Math.sin(around) * from];
    const bow = between(random, 0.05, 0.4);
    const path = bend(start, 4, between(random, 0.17, 0.25) * tall * swell(age, 0.3), () => heading, (t) => 1.5 - bow * t);
    const bloom = ease(0.56, 0.95, growth - between(random, 0, 0.12));
    shape.leaf(start, () => {
      tube(shape, path, { sides: 3, radius: () => 0.0028 * lerp(0.5, 1, age), color: (t) => mix(mix(DEEP, STALK, 0.3 + t), BLUSH, t * 0.3) });
      addHead(shape, random, path[4]!, unit(subtract(path[4]!, path[3]!)), between(random, 0.027, 0.034) * age * lerp(0.5, 1, bloom), bloom, flower);
    });
  }
  return shape.build();
}

/** One of the leaf's three parts, with a notch at its tip and a pale chevron across it. */
function addLeaflet(shape: ShapeBuilder, at: Vec3, up: Vec3, angle: number, rise: number, size: number, narrow: number, shade: number, marked: number): void {
  const right = sideOf(up);
  const level = add(scale(right, Math.cos(angle)), scale(cross(right, up), Math.sin(angle)));
  const forward = unit(add(scale(level, Math.cos(rise)), scale(up, Math.sin(rise))));
  const side = unit(cross(forward, up));
  const face = cross(side, forward);
  const base = mix(DEEP, LEAF, 0.25 + shade * 0.5);
  const blade = mix(LEAF, FRESH, clamp(shade * 0.9 - 0.15));

  /** A corner, and the vertex there. */
  const point = (t: number, edge: number, wide: number, mark: number): readonly [Vec3, number] => {
    // Lifted at the edges and bent down a little at the tip.
    const lift = size * (0.12 * Math.abs(edge) * wide - 0.2 * t * t);
    const place = along(along(along(at, forward, size * t), side, edge * wide * size * 0.47 * narrow), face, lift);
    const color = mix(mix(base, blade, ease(0.1, 0.85, t) * (edge === 0 ? 0.6 : 1)), MARK, mark * marked * (edge === 0 ? 0.9 : 0.65));
    return [place, shape.vertex(place, add(along(face, side, -edge * 0.3), [0, 0.6, 0]), color)];
  };
  const quad = (a: readonly [Vec3, number], b: readonly [Vec3, number], c: readonly [Vec3, number]) => facet(shape, [a[0], b[0], c[0]], [a[1], b[1], c[1]], face);

  const root = point(0, 0, 0, 0);
  let below: (readonly [Vec3, number])[] = [];
  for (const { edge, middle, wide, mark } of ROWS) {
    const row = [point(edge, -1, wide, mark), point(middle, 0, 0, mark), point(edge, 1, wide, mark)];
    for (const s of [0, 1]) {
      if (below.length === 0) quad(root, row[s]!, row[s + 1]!);
      else {
        quad(below[s]!, row[s]!, below[s + 1]!);
        quad(below[s + 1]!, row[s]!, row[s + 1]!);
      }
    }
    below = row;
  }
}

/** A ball of narrow flowers. They open from the bottom up, and the lowest hang down once they are over. */
function addHead(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, size: number, bloom: number, flower: Vec3): void {
  const middle = along(at, up, size * 0.45);
  const green = mix(STALK, flower, 0.35);
  lathe(shape, at, [[0.15, 0], [0.5, 0.25], [0.48, 0.7], [0, 0.95]].map(([r, h]) => [r! * size, h! * size] as const), {
    sides: 6,
    up,
    color: () => mix(STALK, flower, 0.3 + 0.3 * bloom),
  });
  overBall(46, up, -0.6, (out, height) => {
    const open = ease(0, 0.6, bloom * 1.5 - (height + 0.6) * 0.5);
    const faded = ease(-0.25, -0.6, height) * ease(0.7, 1, bloom);
    const own = mix(mix(flower, FLOWER.white, between(random, 0, 0.35)), FADED, faded * 0.7);
    bud(shape, along(middle, out, size * 0.38), unit(along(out, up, lerp(0.7, 0.3, open) - faded * 0.8)), random() * 6, {
      length: size * between(random, 0.42, 0.58) * lerp(0.7, 1, open),
      width: size * lerp(0.13, 0.19, open),
      root: mix(green, own, 0.35 + 0.25 * open),
      tip: mix(green, mix(own, FLOWER.white, 0.35), 0.2 + 0.8 * open),
    });
  });
}

/** A pointed bud with three sides. It is closed, so no dark inside shows wherever it is seen from. */
function bud(shape: ShapeBuilder, at: Vec3, out: Vec3, spin: number, { length, width, root, tip }: { length: number; width: number; root: Vec3; tip: Vec3 }): void {
  const right = sideOf(out);
  const front = cross(right, out);
  const end = along(at, out, length);
  const top = shape.vertex(end, out, tip);
  const corners = [0, 1, 2].map((c) => {
    const angle = spin + (c * Math.PI * 2) / 3;
    const level = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
    const place = along(at, level, width);
    return [place, shape.vertex(place, along(level, out, 0.7), root)] as const;
  });
  corners.forEach(([place, corner], c) => {
    const [next, other] = corners[(c + 1) % 3]!;
    facet(shape, [end, place, next], [top, corner, other], subtract(add(place, next), scale(at, 2)));
  });
}
