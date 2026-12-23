import { createRandom, deriveSeed, type Random } from "../random";
import { flesh } from "../shapes/flesh";
import { add, along, between, blade, clamp, cross, dot, ease, lathe, lerp, scale, unit } from "../shapes/kit";
import { linear, mix, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Prickly pear",
  group: "dry",
  foot: 0.1,
  rustle: { brushes: 3, spread: 0.12, frequency: 1400, fade: 0.03, level: 0.1 },
  grow: pricklyPear,
} satisfies Species;

const OLD = linear("#6f7d5b");
const PAD = linear("#87a274");
const BLUER = linear("#8ba793");
const FRESH = linear("#b0c485");
const SPOT = linear("#d8c890");
const SPINE = linear("#eadfba");
const UNRIPE = linear("#8fa264");
const RED = linear("#a9444a");
const WINE = linear("#7d3450");

/** Where the rings of a pad are, and how wide it is there: a narrow joint, and widest above the middle. */
const ALONG = [0, 0.07, 0.2, 0.38, 0.56, 0.72, 0.85, 0.94, 0.985, 1];
const WIDTH = [0.3, 0.44, 0.68, 0.91, 1, 0.95, 0.77, 0.52, 0.27, 0];
const CORNERS = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);

/** A pad as it will be when mature, and when it buds. */
interface Pad {
  at: Vec3;
  up: Vec3;
  side: Vec3;
  long: number;
  wide: number;
  born: number;
  seed: number;
  /** The pad it grows on, and where on its edge. */
  parent?: Pad;
  spot?: readonly [along: number, across: number];
  bearing: boolean;
}

/** How a pad is now. */
interface Grown {
  at: Vec3;
  size: number;
}

function pricklyPear(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const hue = random();
  const pads = plan(seed, random);
  const grown = new Map<Pad, Grown>();

  // It is stiff, so on a slope it tilts as one.
  shape.leaf([0, 0, 0], () => {
    for (const pad of pads) {
      // The first pads are already there when it is planted.
      const size = ease(pad.born, pad.born + 0.62, growth);
      if (size <= 0.01) continue;
      const parent = pad.parent && grown.get(pad.parent);
      const at = pad.parent && parent && pad.spot ? onPad(pad.parent, parent, pad.spot) : pad.at;
      const now = { at, size };
      grown.set(pad, now);
      const age = clamp((growth - pad.born) / 0.9);
      addPad(shape, pad, now, mix(mix(FRESH, mix(PAD, BLUER, hue), ease(0, 0.55, age)), OLD, pad.parent ? 0 : 0.5 * growth));
      if (pad.bearing) addFruits(shape, pad, now, growth);
    }
  });
  return shape.build();
}

/** Pads grow from the upper edge of older pads, two or three storeys high. */
function plan(seed: number, random: Random): Pad[] {
  const turn = random() * Math.PI * 2;
  const pads: Pad[] = [];
  const grow = (pad: Omit<Pad, "seed">): Pad => {
    const made = { ...pad, seed: deriveSeed(seed, pads.length + 10) };
    pads.push(made);
    return made;
  };
  const long = between(random, 0.23, 0.28);
  const lean = between(random, -0.08, 0.08);
  const flat: Vec3 = [Math.cos(turn), 0, Math.sin(turn)];
  const root = grow({
    at: [0, -0.03, 0],
    up: unit([flat[0] * lean, 1, flat[2] * lean]),
    side: flat,
    long,
    wide: long * between(random, 0.35, 0.4),
    born: -0.4,
    bearing: false,
  });
  const branch = (parent: Pad, slots: readonly number[], born: number, storey: number) => {
    slots.forEach((slot, i) => {
      const angle = slot + between(random, -0.14, 0.14);
      const face = cross(parent.side, parent.up);
      const tilt = between(random, -0.3, 0.3);
      const up = unit(add(add(scale(parent.up, Math.cos(angle * 0.85)), scale(parent.side, Math.sin(angle * 0.85))), add(scale(face, tilt), [0, 0.25, 0])));
      // Each pad is turned a little against the one below, so that the plant is not flat.
      const twist = between(random, 0.3, 0.85) * (random() < 0.5 ? -1 : 1);
      const level = unit(along(parent.side, up, -dot(parent.side, up)));
      const side = add(scale(level, Math.cos(twist)), scale(cross(level, up), Math.sin(twist)));
      const size = parent.long * between(random, 0.72, 0.9);
      const pad = grow({
        at: parent.at,
        up,
        side,
        long: size,
        wide: size * between(random, 0.36, 0.42),
        born: born + i * 0.09 + between(random, 0, 0.05),
        parent,
        spot: rim(angle),
        bearing: storey === 2 || slots.length === 1,
      });
      if (storey === 1) branch(pad, i === 0 || random() < 0.45 ? [-0.62, 0.55] : [between(random, -0.4, 0.4)], pad.born + 0.36, 2);
    });
  };
  branch(root, random() < 0.6 ? [-0.75, 0.68, 0] : [-0.62, 0.6], -0.24, 1);
  return pads;
}

/** Where the edge of a pad is at this angle from its top. */
function rim(angle: number): readonly [number, number] {
  const t = 0.6 + 0.37 * Math.cos(angle);
  return [t, Math.sin(angle) * 0.93];
}

function widthAt(t: number): number {
  const i = Math.max(ALONG.findIndex((at) => at >= t), 1);
  return lerp(WIDTH[i - 1]!, WIDTH[i]!, (t - ALONG[i - 1]!) / (ALONG[i]! - ALONG[i - 1]!));
}

const onPad = (pad: Pad, { at, size }: Grown, [t, across]: readonly [number, number]): Vec3 =>
  along(along(at, pad.up, pad.long * size * t), pad.side, pad.wide * size * across);

function addPad(shape: ShapeBuilder, pad: Pad, now: Grown, color: Vec3): void {
  const { up, side } = pad;
  const [long, wide] = [pad.long * now.size, pad.wide * now.size];
  const thick = (t: number) => long * 0.058 * Math.min(WIDTH[ALONG.indexOf(t)]! * 1.3, 1);
  flesh(shape, ALONG.map((t) => along(now.at, up, long * t)), ALONG, side, {
    corners: CORNERS,
    width: (t) => wide * WIDTH[ALONG.indexOf(t)]!,
    over: thick,
    under: thick,
    color: (t, across) => mix(mix(color, OLD, 0.75 * (1 - ease(0, 0.4, t))), FRESH, 0.3 * ease(0.6, 1, t) + 0.15 * Math.abs(across)),
  });

  // Spots with a few short spines, in slanting rows on both faces.
  const random = createRandom(pad.seed);
  const face = cross(side, up);
  for (const hand of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const t = 0.2 + row * 0.165;
      const columns = 3 + (row % 2);
      for (let column = 0; column < columns; column++) {
        const across = ((column + 0.5) / columns - 0.5) * 1.75 * (columns === 3 ? 0.86 : 1) + between(random, -0.05, 0.05);
        const edge = widthAt(t);
        const bulge = Math.sqrt(Math.max(1 - (across * 0.96) ** 2, 0.05));
        const deep = long * 0.058 * Math.min(edge * 1.3, 1) * bulge;
        const at = along(onPad(pad, now, [t, across * edge]), face, hand * deep * 0.94);
        const out = unit(add(scale(face, hand), scale(side, across * 0.5)));
        addSpot(shape, random, at, out, up, long);
      }
    }
  }
}

function addSpot(shape: ShapeBuilder, random: Random, at: Vec3, out: Vec3, up: Vec3, long: number): void {
  const across = unit(cross(up, out));
  const size = long * 0.019;
  const corners = [0, 1, 2, 3].map((i) => {
    const angle = (i / 4) * Math.PI * 2;
    return shape.vertex(along(along(at, across, Math.cos(angle) * size), up, Math.sin(angle) * size), out, SPOT);
  });
  const top = shape.vertex(along(at, out, size * 0.9), add(out, [0, 0.4, 0]), SPOT);
  corners.forEach((corner, i) => shape.triangle(corner, corners[(i + 1) % 4]!, top));
  for (let i = 0; i < 2; i++) {
    const points = unit(add(add(out, scale(across, between(random, -0.8, 0.8))), scale(up, between(random, -0.6, 0.7))));
    const length = long * between(random, 0.08, 0.15);
    blade(shape, [at, along(at, points, length)], { width: (t) => 0.0014 * (1 - t), side: across, soften: out, color: () => SPINE });
  }
}

/** Fruits sit in a row along the top edge, and ripen from green to red. */
function addFruits(shape: ShapeBuilder, pad: Pad, now: Grown, growth: number): void {
  const random = createRandom(deriveSeed(pad.seed, 1));
  const count = Math.floor(random() * 3.4);
  const first = between(random, -0.55, 0.1);
  for (let i = 0; i < count; i++) {
    const angle = first + i * 0.42;
    const born = 0.6 + random() * 0.15;
    const ripe = between(random, 0.75, 1);
    const age = ease(born, born + 0.28, growth);
    const size = between(random, 0.021, 0.028) * age;
    if (age <= 0) continue;
    const up = unit(add(scale(pad.up, Math.cos(angle)), scale(pad.side, Math.sin(angle) * 0.9)));
    const skinColor = mix(UNRIPE, mix(RED, WINE, random()), ease(0.72, 0.97, growth) * ripe);
    lathe(shape, along(onPad(pad, now, rim(angle)), up, -size * 0.25), [[0.3, 0], [0.62, 0.55], [0.7, 1.15], [0.5, 1.7], [0.3, 1.62], [0, 1.5]].map(([r, h]) => [r! * size, h! * size] as const), {
      sides: 7,
      up,
      color: (t) => mix(mix(UNRIPE, skinColor, 0.45 + t), WINE, t > 0.75 ? 0.5 : 0),
    });
  }
}
