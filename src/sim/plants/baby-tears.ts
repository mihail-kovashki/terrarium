import { createRandom, deriveSeed, type Random } from "../random";
import type { Species } from "../species";
import { add, along, bend, between, clamp, cross, ease, GOLDEN, lerp, scale, sideOf, tube, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";

export default {
  label: "Baby's tears",
  group: "ground cover",
  foot: 0.2,
  rustle: { brushes: 3, spread: 0.12, frequency: 2300, fade: 0.04, level: 0.09 },
  grow: babyTears,
} satisfies Species;

const LEAVES = 1400;
const RUNNERS = 7;
/** Corners of a leaf. */
const ROUND = 7;
/** The edge of the carpet is worked out once in this many directions. */
const BEARINGS = 72;

const DEEP = linear("#34502a");
const SHADED = linear("#577c40");
const LEAF = linear("#86a959");
const FRESH = linear("#b3c77f");
const STEM = linear("#9c8a62");

/** The carpet at one moment: how far it reaches, and how high it is anywhere on it. */
interface Carpet {
  reach(angle: number): number;
  height(x: number, z: number): number;
  /** How deep in a hollow between two mounds this is, from 0 on top to 1. */
  hollow(x: number, z: number): number;
}

function babyTears(seed: number, growth: number): Shape {
  const shape = new ShapeBuilder();
  const whole = createRandom(deriveSeed(seed, 0));
  const full = between(whole, 0.26, 0.3);
  const high = between(whole, 0.09, 0.13);
  const lumps = deriveSeed(seed, 1);
  const tint = between(whole, -0.2, 0.2);
  const stretch = { towards: whole() * Math.PI, by: between(whole, 0.02, 0.1) };

  const ripples = (x: number, z: number) =>
    0.7 * noise(lumps, x * 9 + 40, 0, z * 9 + 40) + 0.3 * noise(lumps, x * 21 + 40, 5, z * 21 + 40);
  const outline = Array.from({ length: BEARINGS }, (_, i) => {
    const angle = (i / BEARINGS) * Math.PI * 2;
    return full * lerp(0.36, 1, growth) * (1 + stretch.by * Math.cos(2 * (angle - stretch.towards)) + 0.34 * (noise(lumps, Math.cos(angle) * 1.7 + 9, 9, Math.sin(angle) * 1.7 + 9) - 0.5));
  });
  const reach = (angle: number) => {
    const at = (((angle / (Math.PI * 2)) % 1) + 1) * BEARINGS;
    const i = Math.floor(at);
    return lerp(outline[i % BEARINGS]!, outline[(i + 1) % BEARINGS]!, at - i);
  };
  const carpet: Carpet = {
    reach,
    height: (x, z) => {
      const inwards = 1 - clamp(Math.hypot(x, z) / reach(Math.atan2(z, x)));
      return high * lerp(0.42, 1, growth) * (1 - (1 - inwards) ** 2.2) ** 0.85 * lerp(0.35, 1.25, ripples(x, z));
    },
    hollow: (x, z) => 1 - ease(0.22, 0.62, ripples(x, z)),
  };

  addMat(shape, carpet);
  const furthest = full * 1.35;
  for (let i = 0; i < LEAVES; i++) {
    const random = createRandom(deriveSeed(seed, i + 10));
    const out = Math.sqrt((i + random()) / LEAVES) * furthest;
    const angle = i * GOLDEN + between(random, -0.2, 0.2);
    // Leaves stay where they came up. Each swells once the edge of the carpet has passed it.
    const inside = carpet.reach(angle) - out;
    if (inside <= 0) continue;
    const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const size = between(random, 0.0135, 0.022) * ease(-0.004, 0.03, inside);
    const y = carpet.height(x, z);
    const normal = slope(carpet, x, z, y);
    const at = along([x, y, z], normal, between(random, 0.1, 0.9) * size);
    const lit = (1 - 0.8 * carpet.hollow(x, z)) * lerp(0.55, 1, clamp(at[1] / (high * 0.4)));
    addDisc(shape, random, at, normal, size, clamp(lit + between(random, -0.3, 0.25)), tint + 0.35 * (1 - ease(0, 0.09, inside)));
  }
  for (let i = 0; i < RUNNERS; i++) addRunner(shape, createRandom(deriveSeed(seed, i + 5000)), i, carpet, growth, tint);
  return shape.build();
}

/** Which way the carpet faces here. */
function slope({ height }: Carpet, x: number, z: number, here = height(x, z)): Vec3 {
  const step = 0.015;
  return unit([here - height(x + step, z), step, here - height(x, z + step)]);
}

/** A dark green skin under the leaves, so that no ground shows between them. */
function addMat(shape: ShapeBuilder, carpet: Carpet): void {
  const [rings, sides] = [6, 18];
  const middle = shape.vertex([0, carpet.height(0, 0) - 0.006, 0], [0, 1, 0], DEEP);
  let inner: number[] = [];
  for (let ring = 1; ring <= rings; ring++) {
    const row = Array.from({ length: sides }, (_, i) => {
      const angle = (i / sides) * Math.PI * 2;
      const out = carpet.reach(angle) * 0.83 * Math.sqrt(ring / rings);
      const [x, z] = [Math.cos(angle) * out, Math.sin(angle) * out];
      const y = ring === rings ? -0.02 : carpet.height(x, z) - 0.006;
      return shape.vertex([x, y, z], slope(carpet, x, z), mix(DEEP, SHADED, 0.45 * (1 - carpet.hollow(x, z))));
    });
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      if (ring === 1) shape.triangle(middle, row[next]!, row[i]!);
      else {
        shape.triangle(inner[i]!, inner[next]!, row[i]!);
        shape.triangle(inner[next]!, row[next]!, row[i]!);
      }
    }
    inner = row;
  }
}

/** One round leaf, with its stalk end in the shade. */
function addDisc(shape: ShapeBuilder, random: Random, at: Vec3, normal: Vec3, size: number, light: number, tint: number): void {
  const tilted = unit(add(normal, [between(random, -0.55, 0.55), 0.25, between(random, -0.55, 0.55)]));
  const right = sideOf(tilted);
  const front = cross(right, tilted);
  const turn = random() * Math.PI * 2;
  const color = mix(SHADED, mix(LEAF, FRESH, clamp(0.25 + tint + random() * 0.35)), light);
  const rim = Array.from({ length: ROUND }, (_, k) => {
    const angle = turn + (k / ROUND) * Math.PI * 2;
    const out = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
    // Shaded with the carpet rather than one by one, or it would glitter.
    const lit = add(along(normal, tilted, 0.5), scale(out, 0.25));
    return shape.vertex(along(at, out, size), lit, k === 0 ? mix(color, DEEP, 0.5) : k === 3 || k === 4 ? mix(color, FRESH, 0.3 * light) : color, 0.08);
  });
  for (let k = 1; k < ROUND - 1; k++) shape.triangle(rim[0]!, rim[k + 1]!, rim[k]!);
}

/** A thread that creeps ahead of the carpet, with small leaves in pairs. */
function addRunner(shape: ShapeBuilder, random: Random, i: number, carpet: Carpet, growth: number, tint: number): void {
  const angle = i * GOLDEN + between(random, -0.3, 0.3);
  const from = carpet.reach(angle) * 0.9;
  const wander = between(random, -1.8, 1.8);
  const length = between(random, 0.05, 0.1) * lerp(0.45, 1, growth);
  const start: Vec3 = [Math.cos(angle) * from, 0.008, Math.sin(angle) * from];
  const path = bend(start, 3, length, (t) => angle + wander * t, () => 0);
  tube(shape, path, { sides: 3, radius: () => 0.0018, color: () => STEM });
  path.slice(1).forEach((at, k) => {
    const size = 0.018 * lerp(1, 0.6, k / 2) * between(random, 0.85, 1.15) * lerp(0.7, 1, growth);
    const heading = angle + (wander * (k + 1)) / 3;
    for (const hand of k === 2 ? [0] : [-1, 1]) {
      const spot: Vec3 = [at[0] - Math.sin(heading) * hand * size, 0.007 + 0.006 * random(), at[2] + Math.cos(heading) * hand * size];
      addDisc(shape, random, spot, unit([between(random, -0.4, 0.4), 1, between(random, -0.4, 0.4)]), size, 0.85, tint + 0.4);
    }
  });
}
