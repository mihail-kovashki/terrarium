import type { ItemKind } from "../items";
import { createRandom, type Random } from "../random";
import { along, between, blade, ease, GOLDEN, join, lathe, lerp, skin, tube, unit } from "./kit";
import { findShape } from "./found";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** What the leaves of a tree look like once they are down. Any other tree lets go of dry, golden ones. */
const FALLEN: Partial<Record<ItemKind, readonly string[]>> = {
  maple: ["#a93c26", "#c4552b", "#d98a34", "#8f2f22"],
  cherry: ["#c96a3c", "#d99a4a", "#a9482f"],
  apple: ["#c7a03f", "#b07a34", "#8f8b3c"],
  birch: ["#dcb545", "#e6c65f", "#b98d34"],
  willow: ["#b3a64c", "#c9b75a", "#9d9440"],
  olive: ["#8f9a72", "#a3a57c", "#a08e58"],
};
const DRY = ["#cf9b45", "#bd7434", "#a8842f", "#c9602e"];
const [EARTH, SHADE, TWIG, BARK] = ["#4a3220", "#3c2a18", "#7a5a3c", "#4f3a28"].map(linear) as [Vec3, Vec3, Vec3, Vec3];

type Spot = { x: number; z: number };
type Height = (x: number, z: number) => number;

/** The ground of the jar, in the places of the jar. */
export interface Lie {
  floor: Height;
  /** Whether a leaf can lie there. */
  open(x: number, z: number): boolean;
  /** How large the leaves are. */
  size: number;
}

/** The three or four colours in which the leaves of this tree lie on the ground. */
const colorsOf = (plant: ItemKind | null): Vec3[] => ((plant && FALLEN[plant]) || DRY).map(linear);

/** One leaf that lies on `surface`, with its tips a little up. */
function lay(shape: ShapeBuilder, random: Random, colors: readonly Vec3[], surface: Height, { x, z }: Spot, heading: number, long: number, lift = 0.003): void {
  const bow = between(random, -0.5, 0.5);
  const curl = between(random, 0.05, 0.22);
  const color = mix(colors[Math.floor(random() * colors.length)]!, SHADE, random() * 0.22);
  const path = Array.from({ length: 8 }, (_, i): Vec3 => {
    const t = i / 7 - 0.5;
    const angle = heading + bow * t;
    const [px, pz] = [x + Math.cos(angle) * t * long, z + Math.sin(angle) * t * long];
    return [px, surface(px, pz) + lift + long * curl * 4 * t * t * (t > 0 ? 1 : 0.5), pz];
  });
  leaf(shape, path, color, long);
}

function leaf(shape: ShapeBuilder, path: readonly Vec3[], color: Vec3, long: number): void {
  blade(shape, path, {
    // Its stalk first, then broad, then drawn out to a tip.
    width: (t) => (t < 0.1 ? long * 0.018 : long * 0.31 * Math.sin(Math.PI * Math.min(((t - 0.08) / 0.92) ** 0.8 * 0.96 + 0.03, 1)) ** 0.9),
    fold: 0.22,
    color: (t, edge) => mix(color, edge === 0 ? linear("#f0d59a") : SHADE, edge === 0 ? 0.22 : 0.16 * t),
  });
}

/** Leaves that lie as they fell, thinner towards the outside. */
function fallen(shape: ShapeBuilder, random: Random, colors: readonly Vec3[], { floor, open, size }: Lie, at: Spot, many: number, wide: number): void {
  for (let i = 0; i < many; i++) {
    const [angle, far] = [i * GOLDEN + random() * 0.7, Math.sqrt((i + 0.5) / many) ** 1.15 * wide * size];
    const spot = { x: at.x + Math.cos(angle) * far, z: at.z + Math.sin(angle) * far };
    if (open(spot.x, spot.z)) lay(shape, random, colors, floor, spot, random() * Math.PI * 2, between(random, 0.056, 0.076) * size, 0.003 + random() * 0.006);
  }
}

/** A heap of leaves that slope down on every side, over a core that no light gets through. */
function heap(shape: ShapeBuilder, seed: number, colors: readonly Vec3[], { floor, size }: Lie, at: Spot, wide: number, high: number): void {
  const random = createRandom(seed);
  const rise = (r: number) => high * size * (1 - ease(0, 1, Math.min(r / (wide * size), 1)));
  const surface: Height = (x, z) => floor(x, z) + rise(Math.hypot(x - at.x, z - at.z)) * (0.86 + 0.28 * noise(seed, x * 22 + 40, 0, z * 22 + 40));
  skin(shape, 7, 25, (row, column) => {
    const [r, angle] = [(row / 6) * wide * size * 0.96, -(column / 24) * Math.PI * 2];
    const [x, z] = [at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r];
    return [x, surface(x, z) - 0.006, z];
  }, () => mix(EARTH, colors[0]!, 0.35));
  const many = Math.round((wide / 0.13) ** 2 * 80);
  for (let i = many - 1; i >= 0; i--) {
    const [angle, r] = [i * GOLDEN, Math.sqrt((i + 0.4) / many) * wide * size * 1.04];
    lay(shape, random, colors, surface, { x: at.x + Math.cos(angle) * r, z: at.z + Math.sin(angle) * r }, angle + between(random, -0.8, 0.8), between(random, 0.056, 0.078) * size, 0.004 + random() * 0.008);
  }
}

/** A little rake: a stick, and a fan of thorns tied to it. It lies where it was put down. */
function rake(shape: ShapeBuilder, { floor, size }: Lie, at: Spot, heading: number): void {
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
  const put = (far: number, side: number, up: number): Vec3 => {
    const [x, z] = [at.x + (cos * far - sin * side) * size, at.z + (sin * far + cos * side) * size];
    return [x, floor(x, z) + up * size, z];
  };
  tube(shape, [-0.16, -0.08, 0, 0.08, 0.13].map((far, i) => put(far, 0.004 * Math.sin(i * 2.3), 0.009 + (i > 2 ? (i - 2) * 0.005 : 0))), {
    sides: 7,
    radius: (t) => lerp(0.0066, 0.0052, t) * size,
    color: (_, i) => mix(TWIG, BARK, 0.3 + 0.3 * Math.sin(i * 2.4)),
  });
  for (let i = -2; i <= 2; i++) {
    tube(shape, [put(0.115, i * 0.004, 0.02), put(0.155, i * 0.017, 0.024), put(0.182, i * 0.025, 0.018), put(0.188, i * 0.026, 0.001)], { sides: 5, radius: (t) => lerp(0.0036, 0.0016, t) * size, color: (t) => mix(BARK, TWIG, t) });
  }
  tube(shape, [-2, -1, 0, 1, 2].map((i) => put(0.146, i * 0.0145, 0.027)), { sides: 5, radius: () => 0.0028 * size, color: () => linear("#e3d5b4") });
}

/** What there is at the tree after so many steps. */
export function underTree(seed: number, plant: ItemKind | null, steps: number, lie: Lie, at: Spot): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(seed);
  const colors = colorsOf(plant);
  if (steps <= 1) fallen(shape, random, colors, lie, at, 26, 0.17);
  else if (steps === 2) {
    heap(shape, seed, colors, lie, at, 0.125, 0.085);
    fallen(shape, random, colors, lie, at, 7, 0.2);
  } else if (steps === 3) {
    heap(shape, seed, colors, lie, at, 0.085, 0.045);
    fallen(shape, random, colors, lie, at, 7, 0.17);
  } else fallen(shape, random, colors, lie, at, 4, 0.15);
  if (steps === 2 || steps === 3) {
    // It lies on the side of the glass, across the view.
    const out = Math.atan2(at.z, at.x);
    const far = 0.15 * lie.size;
    rake(shape, lie, { x: at.x + Math.cos(out) * far, z: at.z + Math.sin(out) * far }, out + Math.PI / 2 + ((seed % 100) / 100 - 0.5) * 0.5);
  }
  return shape.build();
}

/** Leaves that were lost on the way from the heap to the bed. */
export function trail(seed: number, plant: ItemKind | null, lie: Lie, from: Spot, to: Spot): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(seed);
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const far = Math.hypot(dx, dz) || 1;
  const sway = (seed % 2 ? 0.16 : -0.16) * far;
  const [start, end] = [(0.1 * lie.size) / far, 1 - (0.2 * lie.size) / far];
  const many = Math.max(Math.round(((end - start) * far) / 0.075), 2);
  for (let i = 0; i < many; i++) {
    const t = lerp(start, end, (i + between(random, 0.2, 0.8)) / many);
    const aside = Math.sin(Math.PI * t) * sway + between(random, -0.03, 0.03);
    const spot = { x: from.x + dx * t - (dz / far) * aside, z: from.z + dz * t + (dx / far) * aside };
    if (lie.open(spot.x, spot.z)) lay(shape, random, colorsOf(plant), lie.floor, spot, random() * Math.PI * 2, between(random, 0.054, 0.07) * lie.size);
  }
  return shape.build();
}

/**
 * The bed: a ring of leaves around whoever sleeps in it, lower on the side
 * of its nose (`front`, turned as an item is). It is made so that it is a bed as well while
 * nobody lies in it. When it is `done`, a glow-worm sits on its rim, on the side of `eye`, and
 * something small lies beside it.
 */
export function bed(seed: number, plant: ItemKind | null, lie: Lie, at: Spot, rim: number, front: number, done: { eye: number; keepsake: number } | undefined): Shape {
  const shape = new ShapeBuilder();
  const { floor, size, open } = lie;
  const random = createRandom(seed);
  const colors = colorsOf(plant);
  const [middle, wide, high] = [rim * size, (done ? 0.062 : 0.05) * size, (done ? 0.072 : 0.042) * size];
  const surface: Height = (x, z) => {
    const [dx, dz] = [x - at.x, z - at.z];
    const low = 1 - 0.55 * Math.max(Math.cos(Math.atan2(dx, dz) - front), 0) ** 2;
    const across = (Math.hypot(dx, dz) - middle) / wide;
    return floor(x, z) + high * low * Math.exp(-across * across) * (0.8 + 0.4 * noise(seed, x * 20 + 40, 0, z * 20 + 40)) + 0.004;
  };
  skin(shape, 9, 41, (row, column) => {
    const [r, angle] = [(row / 8) * (middle + wide * 1.25), -(column / 40) * Math.PI * 2];
    const [x, z] = [at.x + Math.cos(angle) * r, at.z + Math.sin(angle) * r];
    // It sinks in outside, and where something else stands.
    return [x, surface(x, z) - (row === 8 || !open(x, z) ? 0.03 : 0.006), z];
  }, () => mix(EARTH, colors[0]!, 0.3));
  const leaves = (many: number, from: number, to: number) => {
    for (let i = 0; i < many; i++) {
      const angle = i * GOLDEN;
      const r = Math.sqrt(lerp(from * from, to * to, random()));
      const spot = { x: at.x + Math.cos(angle) * r, z: at.z + Math.sin(angle) * r };
      if (!open(spot.x, spot.z)) continue;
      // Around rather than across, as it turns round and round to make its bed.
      lay(shape, random, colors, surface, spot, angle + Math.PI / 2 + between(random, -0.85, 0.85), between(random, 0.06, 0.082) * size, 0.004 + random() * 0.01);
    }
  };
  leaves(60, 0, middle - wide * 0.5);
  leaves(done ? 400 : 250, middle - wide * 1.2, middle + wide * 1.45);
  if (!done) return shape.build();
  glowworm(shape, at, middle + wide * 0.45, done.eye - 0.5, surface, size);
  // On the side of the glass if there is room, and otherwise further round.
  const beside = [0.5, -1.1, 1.1, -1.6, 1.6, 2.3, -2.3].map((side) => ({ x: at.x + Math.sin(done.eye + side) * (middle + wide * 2.2), z: at.z + Math.cos(done.eye + side) * (middle + wide * 2.2) }));
  const spot = beside.find(({ x, z }) => [-0.05, 0.05].every((d) => open(x + d, z) && open(x, z + d)));
  if (spot) keepsake(shape, done.keepsake, seed, spot, lie);
  return shape.build();
}

/** It has crept up on the rim, and its tail is alight. */
function glowworm(shape: ShapeBuilder, at: Spot, middle: number, side: number, surface: Height, size: number): void {
  const path = Array.from({ length: 9 }, (_, i): Vec3 => {
    const angle = side + ((i / 8 - 0.5) * 0.066 * size) / middle;
    const [x, z] = [at.x + Math.sin(angle) * middle, at.z + Math.cos(angle) * middle];
    return [x, surface(x, z) + 0.022 * size + 0.003 * size * Math.sin(i * 0.8), z];
  });
  const width = (t: number) => 0.0112 * size * Math.sin(Math.PI * lerp(0.12, 0.9, t)) ** 0.6;
  tube(shape, path.slice(0, 6), { sides: 9, radius: (t, i) => width(t * 0.62) * (i % 2 ? 1 : 0.93), color: (_, i) => mix(linear("#5a4030"), linear("#8a6748"), i % 2) });
  tube(shape, path.slice(5), { sides: 9, radius: (t) => width(0.62 + t * 0.38) * 1.06, color: () => linear("#d8f58a"), glow: 1 });
  for (const [end, next, color, glow] of [[path[0]!, path[1]!, "#4a3427", 0], [path[8]!, path[7]!, "#d8f58a", 1]] as const) {
    const out = unit([end[0] - next[0], end[1] - next[1], end[2] - next[2]]);
    const r = width(glow ? 1 : 0) * (glow ? 1.06 : 1);
    lathe(shape, along(end, out, -0.001), [[r, 0], [r * 0.8, r * 0.6], [0, r * 0.95]], { sides: 9, up: out, color: () => linear(color), glow: () => glow });
  }
}

/** Something small that was found on the way: two acorns, a twig with berries, a snail's shell, or a daisy. */
function keepsake(shape: ShapeBuilder, which: number, seed: number, { x, z }: Spot, { floor, size }: Lie): void {
  const y = floor(x, z);
  const from = (what: "acorn" | "snail", dx: number, dz: number, turn: number, larger: number) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const ground = floor(x + dx, z + dz);
    join(shape, findShape({ what, by: 0, plant: null, x, z, seed, born: 0 }, undefined, 1),
      ([px, py, pz]) => [x + dx + (px * cos + pz * sin) * larger, ground + py * larger, z + dz + (pz * cos - px * sin) * larger],
      ([nx, ny, nz]) => [nx * cos + nz * sin, ny, nz * cos - nx * sin]);
  };
  if (which === 0) {
    from("acorn", 0, 0, 0.4, size);
    from("acorn", 0.045 * size, 0.03 * size, 2.3, size * 0.9);
  } else if (which === 1) {
    tube(shape, [[x - 0.05 * size, y + 0.006, z], [x, y + 0.012, z + 0.008], [x + 0.045 * size, y + 0.02, z]], { sides: 5, radius: (t) => lerp(0.0032, 0.0018, t), color: () => BARK });
    for (const [dx, dz] of [[0.052, 0.012], [0.034, -0.02], [0.062, -0.016]] as const) {
      const r = 0.0135 * size;
      const [bx, bz] = [x + dx * size, z + dz * size];
      lathe(shape, [bx, floor(bx, bz), bz], [[0, 0], [r * 0.7, r * 0.3], [r, r], [r * 0.7, r * 1.7], [r * 0.15, r * 1.95], [0, r * 1.85]], { sides: 12, color: (t) => mix(linear("#a3201c"), linear("#d8382a"), t) });
    }
  } else if (which === 2) from("snail", 0, 0, 1.1, size * 0.95);
  else {
    // A daisy that lies on the ground, with its face up.
    tube(shape, [[x - 0.075 * size, y + 0.005, z + 0.02], [x - 0.03 * size, y + 0.008, z + 0.006], [x, y + 0.01, z]], { sides: 5, radius: () => 0.0026, color: () => linear("#6f8a3c") });
    const up: Vec3 = unit([0.15, 1, 0.1]);
    for (let i = 0; i < 13; i++) {
      const angle = (i / 13) * Math.PI * 2;
      const point = (far: number, rise: number): Vec3 => [x + Math.cos(angle) * far * size, y + (0.013 + rise) * size, z + Math.sin(angle) * far * size];
      blade(shape, [point(0.006, 0), point(0.02, 0.003), point(0.034, 0.002)], { width: (t) => (0.0045 + 0.002 * Math.sin(t * Math.PI)) * size * (t === 1 ? 0.5 : 1), color: (t) => mix(linear("#f1ead9"), linear("#ffffff"), t) });
    }
    lathe(shape, [x, y + 0.012 * size, z], [[0.0095 * size, 0], [0.0085 * size, 0.004 * size], [0, 0.0065 * size]], { sides: 10, up, color: () => linear("#e8b52e") });
  }
}
