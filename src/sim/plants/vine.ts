import { createRandom, deriveSeed, type Random } from "../random";
import { linear, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";

export default {
  label: "Vine",
  group: "ferns and leaves",
  foot: 0.11,
  clings: true,
  rustle: { brushes: 5, spread: 0.42, frequency: 1900, fade: 0.05, level: 0.12 },
  grow: vine,
} satisfies Species;

/** Distance between the rings of a stem. */
const STEP = 0.03;
const SIDES = 5;
/** How far behind the tip a leaf is fully open. */
const OPENING = 0.22;
/** The growing tip lifts over this length, then settles as the vine moves on. */
const LIFT_LENGTH = 0.16;
const LIFT = 0.045;

const OLD_LEAF = linear("#456e58");
const LEAF = linear("#62906a");
const NEW_LEAF = linear("#a9c47c");
const VEIN = linear("#b5cc98");
const WOOD = linear("#7d6c50");
const NEW_STEM = linear("#92a566");

/** Half of a heart, from the notch at the stalk to the tip: across, then along. */
const HALF_HEART: [across: number, along: number][] = [
  [0, 0],
  [0.13, -0.1],
  [0.3, -0.11],
  [0.45, 0],
  [0.52, 0.19],
  [0.47, 0.4],
  [0.34, 0.6],
  [0.17, 0.77],
  [0, 0.92],
];
const HEART = [
  ...HALF_HEART,
  ...HALF_HEART.slice(1, -1)
    .reverse()
    .map(([across, along]): [number, number] => [-across, along]),
];
const HEART_CENTRE = 0.32;

interface Stem {
  seed: number;
  /** Where it starts, and the height it comes down from. */
  origin: Vec3;
  heading: number;
  /** Full grown length, measured along the ground. */
  reach: number;
  /** The length at growth 0, and the growth at which it sets off. */
  planted: number;
  start: number;
  thickness: number;
  arch: number;
}

/**
 * A creeping vine. Every stem follows a path fixed by its seed, and growing only
 * moves its tip along that path. The parts still to come wait at the tip with no
 * size, so nothing ever pops in and the vertices always match between ages.
 */
function vine(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const count = 3 + Math.floor(random() * 3);
  const facing = random() * Math.PI * 2;
  const spread = Math.PI * between(random, 1.5, 2) * (1 - 1 / count);

  for (let i = 0; i < count; i++) {
    const own = deriveSeed(seed, i + 1);
    const chance = createRandom(own);
    // Neighbours in age should not be neighbours on the ground.
    const slot = (i * 2) % count + (count % 2 === 0 && i * 2 >= count ? 1 : 0);
    const reach = between(chance, 0.64, 0.9) - count * 0.015;
    addStem(shape, growth, count === 3 ? 2 : 1, {
      seed: own,
      origin: [0, 0, 0],
      heading: facing + (slot / (count - 1)) * spread + between(chance, -0.18, 0.18),
      reach,
      planted: i === 0 ? 0.2 : i === 1 ? between(chance, 0.08, 0.15) : 0,
      start: i < 2 ? 0 : 0.04 + (i - 2) * 0.12 + chance() * 0.08,
      thickness: between(chance, 0.01, 0.013),
      arch: between(chance, 0.035, 0.1),
    });
  }
  return shape.build();
}

function addStem(shape: ShapeBuilder, growth: number, maxShoots: number, stem: Stem): void {
  const { seed, reach, planted, start } = stem;
  const age = clamp((growth - start) / (1 - start));
  // Quicker at first, so a young plant fills out early.
  const length = planted + (reach - planted) * age * (1.6 - 0.6 * age);
  const path = layPath(stem);

  const at = (along: number): Vec3 => {
    const [x, y, z] = pointOn(path, along);
    const lift = LIFT * Math.min(length / LIFT_LENGTH, 1);
    return [x, y + lift * (1 - clamp((length - along) / LIFT_LENGTH)) ** 2, z];
  };

  addTube(shape, stem, length, at);

  const random = createRandom(deriveSeed(seed, 100));
  let side = random() < 0.5 ? -1 : 1;
  let shoots = 0;
  let node = maxShoots > 0 ? 0.015 : 0.05;
  for (let i = 0; node < reach - 0.01; i++) {
    const own = createRandom(deriveSeed(seed, 200 + i));
    const along = Math.min(node, length);
    const heading = headingOn(path, along);
    const joint = at(along);
    shape.leaf(joint, () =>
      addLeaf(shape, own, joint, heading, side, clamp((length - node) / OPENING)),
    );

    const setsOff = start + ((node + LIFT_LENGTH + 0.1 - planted) / (reach - planted)) * (1 - start);
    if (shoots < maxShoots && node > 0.13 && setsOff < 0.75 && own() < 0.45) {
      shoots++;
      addStem(shape, growth, 0, {
        seed: deriveSeed(seed, 300 + i),
        origin: pointOn(path, node),
        heading: headingOn(path, node) - side * between(own, 0.7, 1.1),
        reach: between(own, 0.16, 0.3),
        planted: 0,
        start: Math.max(setsOff, 0.35),
        thickness: stem.thickness * 0.65,
        arch: between(own, 0.01, 0.05),
      });
    }
    side = -side;
    node += between(own, 0.04, 0.055);
  }
}

/** Points along the ground, STEP apart. */
function layPath({ seed, origin, heading, reach, arch }: Stem): Vec3[] {
  const random = createRandom(deriveSeed(seed, 1));
  const winding = between(random, 0.65, 1.05) * (random() < 0.5 ? -1 : 1);
  const wave = (Math.PI * 2) / between(random, 0.38, 0.6);
  const phase = between(random, -0.6, 0.6);
  const bend = between(random, -0.8, 0.8);
  const landing = between(random, 0.36, 0.5);
  const secondArch = between(random, 0.03, 0.11);
  const secondLength = between(random, 0.26, 0.36);

  const path: Vec3[] = [];
  let [x, , z] = origin;
  for (let i = 0; i <= Math.ceil(reach / STEP) + 1; i++) {
    const along = i * STEP;
    const first = clamp(along / landing);
    const second = clamp((along - landing * 0.8) / secondLength);
    const y =
      0.012 +
      origin[1] * (1 - first) ** 2 +
      arch * 6.75 * first * (1 - first) ** 2 +
      secondArch * Math.sin(Math.PI * second) ** 2;
    path.push([x, y, z]);
    const turn =
      heading + bend * along + winding * (Math.sin(wave * along + phase) - Math.sin(phase));
    x += Math.cos(turn) * STEP;
    z += Math.sin(turn) * STEP;
  }
  return path;
}

function pointOn(path: Vec3[], along: number): Vec3 {
  const i = Math.min(Math.floor(along / STEP), path.length - 2);
  return mix(path[i]!, path[i + 1]!, along / STEP - i);
}

function headingOn(path: Vec3[], along: number): number {
  const before = pointOn(path, Math.max(along - STEP, 0));
  const after = pointOn(path, along + STEP);
  return Math.atan2(after[2] - before[2], after[0] - before[0]);
}

function addTube(
  shape: ShapeBuilder,
  { reach, thickness }: Stem,
  length: number,
  at: (along: number) => Vec3,
): void {
  const rings = Math.ceil(reach / STEP);
  let previous = 0;
  for (let i = 0; i <= rings; i++) {
    const along = Math.min(i * STEP, length);
    const behind = length - along;
    const radius = (thickness * behind) / (behind + 0.12);
    const centre = at(along);
    const forward = unit(subtract(at(along + 0.01), at(Math.max(along - 0.01, 0))));
    const across = unit([-forward[2], 0, forward[0]]);
    const up = cross(across, forward);
    const color = mix(NEW_STEM, WOOD, clamp(behind / 0.5));
    const ring = shape.vertex(add(centre, scale(across, radius)), across, color);
    for (let s = 1; s < SIDES; s++) {
      const angle = (s / SIDES) * Math.PI * 2;
      const out = add(scale(across, Math.cos(angle)), scale(up, Math.sin(angle)));
      shape.vertex(add(centre, scale(out, radius)), out, color);
    }
    if (i > 0) {
      for (let s = 0; s < SIDES; s++) {
        const next = (s + 1) % SIDES;
        shape.triangle(previous + s, ring + s, previous + next);
        shape.triangle(previous + next, ring + s, ring + next);
      }
    }
    previous = ring;
  }
}

/** One leaf on its stalk. `open` runs from 0, a point on the stem, to 1. */
function addLeaf(
  shape: ShapeBuilder,
  random: Random,
  node: Vec3,
  stemHeading: number,
  side: number,
  open: number,
): void {
  const size = between(random, 0.078, 0.112) * open * (2 - open);
  const stalk = between(random, 0.35, 0.65) * size;
  const heading = stemHeading + side * between(random, 0.75, 1.35);
  // Young leaves stand up, then lie back as they open.
  const pitch = between(random, -0.35, 0.15) + (1 - open) * 0.8;
  const roll = between(random, -0.35, 0.35);
  const width = between(random, 0.95, 1.15);
  const tint = random();

  const out: Vec3 = [Math.cos(heading), 0, Math.sin(heading)];
  const level: Vec3 = [-out[2], 0, out[0]];
  const axis = add(scale(out, Math.cos(pitch)), [0, Math.sin(pitch), 0]);
  const flat = cross(level, axis);
  const across = add(scale(level, Math.cos(roll)), scale(flat, Math.sin(roll)));
  const face = cross(across, axis);

  const base = add(node, add(scale(out, stalk * 0.6), [0, stalk * 0.9, 0]));
  const grown = mix(NEW_LEAF, mix(LEAF, OLD_LEAF, tint), open ** 1.5);
  addStalk(shape, node, base, level, size * 0.035, mix(NEW_STEM, grown, 0.4));

  const point = (u: number, v: number, vein: number) => {
    // A shallow dome with a crease down the middle.
    const height = 0.1 * Math.abs(u) - 0.55 * u * u - 0.3 * (v - 0.2) ** 2;
    const offset = add(scale(across, u * width), add(scale(axis, v), scale(face, height)));
    const [x, y, z] = add(base, scale(offset, size));
    const normal = add(face, add(scale(across, u * 1.1), scale(axis, (v - 0.3) * 0.6)));
    return shape.vertex([x, Math.max(y, 0.004), z], normal, mix(grown, VEIN, vein));
  };

  const centre = point(0, HEART_CENTRE, 0.35);
  const outer = HEART.map(([u, v]) => point(u, v, u === 0 ? 0.2 : 0.06));
  // The middle needs only half as many points as the edge.
  const inner = HEART.filter((_, i) => i % 2 === 0).map(([u, v]) =>
    point(u * 0.55, HEART_CENTRE + (v - HEART_CENTRE) * 0.55, u === 0 ? 0.35 : 0),
  );
  for (let i = 0; i < inner.length; i++) {
    const next = (i + 1) % inner.length;
    const edge = outer[i * 2 + 1]!;
    shape.triangle(centre, inner[i]!, inner[next]!);
    shape.triangle(inner[i]!, outer[i * 2]!, edge);
    shape.triangle(inner[i]!, edge, inner[next]!);
    shape.triangle(inner[next]!, edge, outer[next * 2]!);
  }
}

function addStalk(
  shape: ShapeBuilder,
  from: Vec3,
  to: Vec3,
  across: Vec3,
  radius: number,
  color: Vec3,
): void {
  const up = unit(cross(across, subtract(to, from)));
  const sides = [across, add(scale(across, -0.5), up), add(scale(across, -0.5), scale(up, -1))];
  const bottom = sides.map((out) => shape.vertex(add(from, scale(out, radius)), out, color));
  const top = sides.map((out) => shape.vertex(add(to, scale(out, radius)), out, color));
  for (let s = 0; s < 3; s++) {
    const next = (s + 1) % 3;
    shape.triangle(bottom[s]!, top[s]!, bottom[next]!);
    shape.triangle(bottom[next]!, top[s]!, top[next]!);
  }
}

const between = (random: Random, low: number, high: number) => low + (high - low) * random();
const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by];
const mix = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(subtract(b, a), t));
const unit = (a: Vec3): Vec3 => scale(a, 1 / (Math.hypot(...a) || 1));
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
