import { createRandom, deriveSeed, type Random } from "../random";
import { linear, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import type { Species } from "../species";
import { ease, lerp } from "../math";

export default {
  label: "Moss",
  group: "ground cover",
  foot: 0.2,
  clings: true,
  rustle: { brushes: 2, spread: 0.07, frequency: 900, fade: 0.06, level: 0.16 },
  grow: moss,
} satisfies Species;

const CUSHIONS = 13;
/** Cushions that are already there when the moss is planted. */
const PLANTED = 4;
/** Small cushions that an old moss starts on the bare ground around it, one after the other. */
const LATE_CUSHIONS = 7;
const BLADES = 2700;
const STALKS = 8;
/** Stalks that only an old moss has. */
const LATE_STALKS = 16;

/** How far inside another cushion a blade must be to have shrunk away. */
const BURIED = 0.025;
/** How far a cushion darkens its neighbours. */
const SHADE = 0.05;

const DEEP = linear("#394a2d");
const BODY = linear("#687d47");
const TIP = linear("#a8b974");
const TIP_WARM = linear("#bcbb7c");
const STALK = linear("#8a664c");
const GOLDEN = linear("#cfb866");
const CAPSULE = linear("#ad8056");

/** What the seed decides about a cushion, whatever its age. */
interface Bud {
  seed: number;
  /** The cushion this one buds from, in the direction `angle`. */
  parent: number;
  angle: number;
  closeness: number;
  /** Mature radius. */
  full: number;
  /** Height as a share of the radius. */
  rise: number;
  /** How much warmer than its neighbours it is, from 0 to 1. */
  warmth: number;
  start: number;
  startSize: number;
  /** How far a cushion that came late has got, from 0 to 1. */
  arrived?: number;
  lumps: [number, number, number];
}

/** A bud at one moment of growth. */
interface Cushion extends Bud {
  x: number;
  z: number;
  radius: number;
}

/** A point on a cushion, as an offset from its middle when its radius is 1. */
interface Spot {
  offset: Vec3;
  normal: Vec3;
}

/** Moss in cushions. As it grows old they swell into each other, turn golden at the tips, send up more stalks and start new ones around them. */
function moss(seed: number, growth: number, elder: number): Shape {
  const shape = new ShapeBuilder();
  const own = createBuds(seed);
  const buds = age(own, elder);
  if (elder > 0) buds.push(...lateBuds(seed, own, elder));
  const cushions = place(buds, growth);
  const stages = [1, 0.2].map((stage) => place(buds, stage));

  const area = buds.slice(0, CUSHIONS).reduce((sum, bud) => sum + bud.full ** 2, 0);
  for (const [i, cushion] of cushions.entries()) {
    const near = neighbours(cushions, cushion);
    const lives = stages.map((stage) => ({
      own: stage[i]!,
      near: neighbours(stage, stage[i]!),
    }));
    const middle: Vec3 = [cushion.x, 0, cushion.z];
    shape.leaf(middle, () => addDome(shape, near, cushion));
    const count = Math.round((BLADES * cushion.full ** 2) / area);
    for (let blade = 0; blade < count; blade++) {
      const random = createRandom(deriveSeed(cushion.seed, blade));
      const around = blade * 2.39996 + (random() - 0.5) * 0.25;
      const down = Math.acos(1 - (blade + random()) / count) / (Math.PI / 2);
      // Leaves out blades that spend their whole life inside another cushion.
      // This looks at fixed stages, not at `growth`, so no blade comes or goes.
      const spot = spotOn(cushion, around, down);
      const seen = lives.some(({ own, near }) => {
        const position = locate(own, spot.offset);
        return near.every((other) => depthIn(other, position) < 0.3 * own.radius);
      });
      if (seen) shape.leaf(middle, () => addBlade(shape, near, cushion, spot, random, growth, elder));
    }
  }
  for (let i = 0; i < STALKS; i++) {
    addStalk(shape, cushions, deriveSeed(seed, 500 + i), growth);
  }
  if (elder > 0) for (let i = 0; i < LATE_STALKS; i++) {
    addStalk(shape, cushions, deriveSeed(seed, 700 + i), elder, i / LATE_STALKS * 0.75);
  }
  return { ...shape.build(), drapes: true };
}

/** Old cushions are wider and rounder. The small ones have more to catch up. */
function age(buds: Bud[], elder: number): Bud[] {
  if (elder === 0) return buds;
  return buds.map((bud, i) => ({
    ...bud,
    full: bud.full * (1 + elder * lerp(0.08, i > 5 ? 0.45 : 0.2, bud.warmth)),
    rise: bud.rise * (1 + 0.16 * elder),
  }));
}

function createBuds(seed: number): Bud[] {
  const patch = createRandom(deriveSeed(seed, 0));
  const width = lerp(0.58, 0.72, patch());
  const turn = patch() * Math.PI * 2;

  const buds: Bud[] = [];
  for (let i = 0; i < CUSHIONS; i++) {
    const own = deriveSeed(seed, i + 1);
    const random = createRandom(own);
    const inner = i <= 5;
    buds.push({
      seed: own,
      parent: inner ? 0 : 1 + Math.floor(random() * 5),
      // Golden angles keep the patch roughly round without looking arranged.
      angle: turn + i * 2.4 + (random() - 0.5) * 1.1,
      closeness: lerp(0.55, 0.76, random()),
      full:
        i === 0
          ? lerp(0.17, 0.21, random())
          : inner
            ? lerp(0.08, 0.17, random())
            : lerp(0.05, 0.1, random()),
      rise: i === 0 ? lerp(0.58, 0.68, random()) : lerp(0.48, 0.74, random()),
      warmth: random(),
      start: i < PLANTED ? 0 : lerp(0, 0.5, (i - PLANTED + random()) / (CUSHIONS - PLANTED)),
      startSize: i < PLANTED ? lerp(0.3, 0.44, random()) : 0,
      lumps: [random() * 6.3, random() * 6.3, random() * 6.3],
    });
  }

  const cushions = place(buds, 1);
  const span = (axis: "x" | "z") =>
    Math.max(...cushions.map((c) => c[axis] + c.radius)) -
    Math.min(...cushions.map((c) => c[axis] - c.radius));
  const fit = width / ((span("x") + span("z")) / 2);
  return buds.map((bud) => ({ ...bud, full: bud.full * fit }));
}

const lateFrom = (i: number): number => i * 0.09;
/** How many of those can be seen on moss this old. */
export const countLateCushions = (elder: number): number => Array.from({ length: LATE_CUSHIONS }, (_, i) => lateFrom(i)).filter((born) => elder > born + 0.12).length;

/** The cushions an old moss has started so far. Most come in the first months, when little else changes. */
function lateBuds(seed: number, own: Bud[], elder: number): Bud[] {
  const cushions = place(own, 1);
  const turn = createRandom(deriveSeed(seed, 800))() * Math.PI * 2;
  return Array.from({ length: LATE_CUSHIONS }, (_, i): Bud => {
    const random = createRandom(deriveSeed(seed, 801 + i));
    const angle = turn + i * 2.4 + (random() - 0.5) * 0.7;
    // From the outermost cushion on that side, so that it lands on open ground.
    const reach = ({ x, z, radius }: Cushion) => x * Math.cos(angle) + z * Math.sin(angle) + radius;
    const parent = cushions.reduce((most, cushion, at) => (reach(cushion) > reach(cushions[most]!) ? at : most), 0);
    const born = lateFrom(i);
    return {
      seed: deriveSeed(seed, 820 + i),
      parent,
      angle,
      closeness: lerp(1.08, 1.6, random()),
      full: lerp(0.05, 0.105, random()),
      rise: lerp(0.5, 0.72, random()),
      warmth: random(),
      start: 0,
      startSize: 0,
      arrived: ease(born, born + 0.4, elder),
      lumps: [random() * 6.3, random() * 6.3, random() * 6.3],
    };
  }).filter(({ arrived }) => arrived! > 0);
}

/** Sizes every cushion for this growth, pushing buds outwards as their parents swell. */
function place(buds: Bud[], growth: number): Cushion[] {
  const cushions: Cushion[] = [];
  for (const bud of buds) {
    // Buds swell gently from nothing, but the first day must already show on the
    // cushions that were planted.
    const grown =
      bud.startSize > 0
        ? growth
        : ease(bud.start, 1.15, growth) / ease(bud.start, 1.15, 1);
    const radius = bud.full * lerp(bud.startSize, 1, grown) * (bud.arrived ?? 1);
    const parent = cushions[bud.parent];
    const distance = parent ? (parent.radius + radius * 0.6) * bud.closeness : 0;
    cushions.push({
      ...bud,
      radius,
      x: (parent?.x ?? 0) + Math.cos(bud.angle) * distance,
      z: (parent?.z ?? 0) + Math.sin(bud.angle) * distance,
    });
  }
  return cushions;
}

/** `down` runs from 0 at the crown to 1 at the ground. */
function spotOn({ rise, lumps }: Bud, around: number, down: number): Spot {
  const slope = (down * Math.PI) / 2;
  const out = Math.sin(slope);
  const x = Math.cos(around) * out;
  const z = Math.sin(around) * out;
  const lump =
    1 +
    out *
      (0.09 * Math.sin(2 * around + lumps[0]) +
        0.06 * Math.sin(3 * around + lumps[1]) +
        0.03 * Math.sin(5 * around + lumps[2]));
  // Flatter on top and steeper at the side than a ball, as cushions are.
  const up = lerp(Math.cos(slope), Math.sqrt(Math.max(Math.cos(slope), 0)), 0.3) * rise;
  return {
    offset: [x * lump, up * lump, z * lump],
    normal: unit([x * rise, Math.cos(slope) + 0.12, z * rise]),
  };
}

function locate({ x, z, radius }: Cushion, [dx, dy, dz]: Vec3): Vec3 {
  return [x + dx * radius, dy * radius, z + dz * radius];
}

/** How far inside `cushion` a point is, negative when outside. */
function depthIn(cushion: Cushion, point: Vec3): number {
  const dx = point[0] - cushion.x;
  const dy = point[1] / cushion.rise;
  const dz = point[2] - cushion.z;
  return cushion.radius - Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** The other cushions close enough to touch or shade this one. */
function neighbours(cushions: Cushion[], own: Cushion): Cushion[] {
  const reach = own.radius * 1.2 + SHADE;
  return cushions.filter(
    (other) =>
      other !== own && Math.hypot(other.x - own.x, other.z - own.z) < other.radius + reach,
  );
}

/**
 * How a point on one cushion sits among the others. `depth` is how far inside
 * another cushion it is, negative when outside. `light` is 0 in creases and at
 * the ground, and 1 out in the open.
 */
function setting(near: Cushion[], own: Cushion, position: Vec3) {
  let depth = -Infinity;
  let light = 1;
  for (const other of near) {
    const inside = depthIn(other, position);
    depth = Math.max(depth, inside);
    // The shade scales with the cushion casting it, so a new bud casts none.
    light = Math.min(light, ease(0, Math.min(SHADE, other.radius * 0.6) + 1e-6, -inside));
  }
  const height = position[1] / (own.radius * own.rise + 1e-6);
  return { depth, light: light * lerp(0.35, 1, ease(-0.1, 0.6, height)) };
}

function addDome(shape: ShapeBuilder, near: Cushion[], cushion: Cushion): void {
  const around = cushion.full > 0.1 ? 24 : 14;
  const rings = 5;
  const colorAt = (p: Vec3) => blend(DEEP, BODY, lerp(0.35, 0.95, setting(near, cushion, p).light));

  const crown = locate(cushion, spotOn(cushion, 0, 0).offset);
  let above = [shape.vertex(crown, [0, 1, 0], colorAt(crown))];
  for (let ring = 1; ring <= rings; ring++) {
    const row: number[] = [];
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const { offset, normal } = spotOn(cushion, angle, Math.min(ring / (rings - 1), 1));
      const position = locate(cushion, offset);
      if (ring < rings) {
        row.push(shape.vertex(position, normal, colorAt(position)));
        continue;
      }
      // The skirt goes below ground, so that no gap shows on uneven soil.
      const [x, , z] = position;
      const depth = -0.04 * Math.min(cushion.radius / 0.06, 1);
      row.push(shape.vertex([lerp(cushion.x, x, 0.9), depth, lerp(cushion.z, z, 0.9)], normal, DEEP));
    }
    for (let i = 0; i < around; i++) {
      const next = (i + 1) % around;
      if (ring === 1) {
        shape.triangle(above[0]!, row[next]!, row[i]!);
      } else {
        shape.triangle(above[i]!, above[next]!, row[i]!);
        shape.triangle(above[next]!, row[next]!, row[i]!);
      }
    }
    above = row;
  }
}

/**
 * A single blade, made of two triangles back to back. Renderers turn the normal
 * round on the back of a triangle, which would leave half the blades dark. The
 * hair's breadth between the two keeps them from flickering.
 */
function addBlade(
  shape: ShapeBuilder,
  near: Cushion[],
  cushion: Cushion,
  { offset, normal }: Spot,
  random: Random,
  growth: number,
  elder: number,
): void {
  const position = locate(cushion, offset);
  const { depth, light } = setting(near, cushion, position);
  const birth = random() * 0.5;
  const size =
    // On a steep stone the cushions lie further apart, and show what is hidden here.
    lerp(0.6, 1, ease(-BURIED, 0, -depth)) *
    (cushion.radius / cushion.full) ** 0.7 *
    lerp(0.6, 1, ease(birth, birth + 0.4, growth)) *
    (1 + 0.25 * elder);
  const height = size * lerp(0.014, 0.027, random() ** 1.5);
  const width = size * lerp(0.0065, 0.0095, random());

  // Moss reaches for the light, so blades on the sides bend upwards and show
  // their faces, not their points, to someone looking at them.
  const nx = normal[0];
  const nz = normal[2];
  const ux = nx * 0.6 + (random() - 0.5) * 0.6;
  const uy = 0.9;
  const uz = nz * 0.6 + (random() - 0.5) * 0.6;
  const facing = Math.atan2(nz, nx) + (random() - 0.5) * 2;
  const fx = Math.cos(facing);
  const fz = Math.sin(facing);
  const at = (side: number, up: number, front: number): Vec3 => [
    position[0] + fz * side + ux * up + fx * front,
    position[1] + uy * up,
    position[2] - fx * side + uz * up + fz * front,
  ];

  const root = blend(DEEP, BODY, light * lerp(0.45, 0.8, random()));
  const bright = blend(blend(TIP, TIP_WARM, random() * cushion.warmth), GOLDEN, elder * lerp(0.2, 0.85, cushion.warmth));
  const tip = blend(BODY, bright, light * lerp(0.25, 0.8, random()));
  const thickness = size * 0.0002;
  const left = shape.vertex(at(-width, -0.3 * height, 0), normal, root);
  const right = shape.vertex(at(width, -0.3 * height, 0), normal, root);
  const front = shape.vertex(at(0, height, thickness), normal, tip);
  const back = shape.vertex(at(0, height, -thickness), normal, tip);
  shape.triangle(left, right, front);
  shape.triangle(right, left, back);
}

/** A thread-thin stalk with a nodding capsule, the last thing a moss grows. */
function addStalk(shape: ShapeBuilder, cushions: Cushion[], seed: number, growth: number, born?: number): void {
  const random = createRandom(seed);
  const cushion = cushions[Math.floor(random() ** 1.5 * 6)]!;
  const position = locate(cushion, spotOn(cushion, random() * 6.3, 0.1 + random() * 0.4).offset);
  const usual = lerp(0.6, 0.85, random());
  const birth = born ?? usual;
  const { depth } = setting(neighbours(cushions, cushion), cushion, position);
  const grown = ease(birth, birth + 0.25, growth) * ease(-BURIED, 0, -depth);
  const height = lerp(0.08, 0.13, random()) * grown;
  const angle = random() * 6.3;
  const lean = lerp(0.1, 0.35, random()) * height;
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  const along = (out: number, up: number): Vec3 => [
    position[0] + dx * lean * out,
    position[1] + height * up,
    position[2] + dz * lean * out,
  ];

  const thin = 0.0026 * grown;
  const fat = 0.0095 * grown;
  const rings: [Vec3, number, Vec3][] = [
    [along(0, 0), thin, BODY],
    [along(0.25, 0.55), thin, STALK],
    [along(0.8, 0.95), thin, STALK],
    [along(1.05, 1.02), fat * 0.8, CAPSULE],
    [along(1.3, 1.1), fat, CAPSULE],
    [along(1.6, 1.2), fat * 0.25, TIP_WARM],
  ];
  const sides = 4;
  shape.leaf(position, () => {
    let below: number[] = [];
    for (const [center, radius, color] of rings) {
      const row = Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        const [x, z] = [Math.cos(a), Math.sin(a)];
        return shape.vertex(
          [center[0] + x * radius, center[1], center[2] + z * radius],
          [x, 0.5, z],
          color,
        );
      });
      for (let i = 0; i < below.length; i++) {
        const next = (i + 1) % sides;
        shape.triangle(below[i]!, row[i]!, row[next]!);
        shape.triangle(below[i]!, row[next]!, below[next]!);
      }
      below = row;
    }
  });
}

function blend(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function unit([x, y, z]: Vec3): Vec3 {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
