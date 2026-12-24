import { createRandom, deriveSeed, type Random } from "../random";
import { add, along, between, clamp, cross, dot, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "./kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "./shape";

/** Where the mature tree carries leaves, and how far they reach around that point. */
export interface Target {
  at: Vec3;
  size: number;
}

/** A bunch of leaves at the end of a branch, as it is at the plant's present age. */
export interface Bunch extends Target {
  /** The way its branch points. */
  out: Vec3;
  /** From 0 when it sprouts to 1 when it is full. */
  age: number;
  /** 0 deep inside the crown or under it, and 1 at the top and the rim. */
  light: number;
  growth: number;
  /** How far this whole tree strays from the usual colour, from -1 to 1. */
  tint: number;
}

/** A place on the bark. */
export interface Bark {
  at: Vec3;
  /** How far along its limb, from 0 to 1. */
  t: number;
  angle: number;
  /** 1 where the tree is thickest, down to 0 for the finest twig. */
  thick: number;
  trunk: boolean;
}

export interface Tree {
  /** The mature trunk, from the ground up. */
  trunk(random: Random): Vec3[];
  /** The mature crown. Branches find their own way to it. */
  crown(random: Random, trunk: readonly Vec3[]): Target[];
  /** The share of the trunk that carries no branches. */
  bare: number;
  /** How steeply branches like to rise, in radians. */
  rise: number;
  /** How much a branch goes out of its way for that angle. 1.6 when left out. */
  strict?: number;
  /** How far branches bow upwards on their way, as a share of their length. */
  bow: number;
  /** How crooked they are, as a share of their length. */
  crooked: number;
  /** The radius of the finest twig, and how quickly limbs thicken with the number of twigs they carry. */
  twig: number;
  thicken: number;
  /** Corners around the trunk. */
  sides?: number;
  bark(place: Bark, seed: number): Vec3;
  /** Changes the trunk's radius, for roots, rings and scars. */
  girth?(place: Omit<Bark, "at">, seed: number): number;
  /** Shades the trunk by the form that `girth` gives it. Only for one that swells or folds a lot. */
  carved?: boolean;
  /** Moss climbs its foot when it is old. */
  mossy?: boolean;
  leaves(shape: ShapeBuilder, bunch: Bunch, random: Random): void;
  /** Anything else on the trunk, given its path and radius at each point. */
  extras?(shape: ShapeBuilder, path: readonly Vec3[], radius: readonly number[], random: Random): void;
}

interface Node {
  at: Vec3;
  parent: number;
  /** When it starts to grow. */
  born: number;
  trunk: boolean;
  /** How many twigs it carries when mature. */
  carries: number;
}

const MOSS = linear("#6d8040");
const UP: Vec3 = [0, 1, 0];
/** How long a branch takes to reach its length. */
const UNFOLD = 0.5;

/**
 * Grows any tree. The crown is laid out first, and each bunch of leaves is then joined
 * to the nearest limb that it can be reached from at a natural angle. That gives every
 * species its own outline, and still branches that fork and thicken as real ones do.
 * An old tree is stouter above all, with a wider and fuller crown.
 */
export function growTree(seed: number, growth: number, elder: number, tree: Tree): Shape {
  const shape = new ShapeBuilder();
  const random = createRandom(deriveSeed(seed, 0));
  const tint = between(random, -1, 1);
  const size = between(random, 0.9, 1.04) * lerp(0.4, 1, growth) * lerp(1, 1.05, elder);
  const spread = lerp(1, 1.14, elder);
  const trunk = tree.trunk(random);
  const targets = tree.crown(random, trunk);
  const { nodes, ends } = branch(tree, trunk, targets, random);

  // Each part is moved along by whatever carries it, so that nothing ever comes loose.
  const places: Vec3[] = [];
  const carried = nodes.map(() => 0);
  nodes.forEach(({ at, parent, born, trunk: main }) => {
    const from = nodes[parent];
    places.push(from ? along(places[parent]!, subtract(at, from.at), size * (main ? 1 : spread) * ease(born, born + UNFOLD, growth)) : at);
  });
  for (const end of ends) carried[end] = ease(nodes[end]!.born, nodes[end]!.born + UNFOLD, growth);
  for (let i = nodes.length - 1; i > 0; i--) carried[nodes[i]!.parent]! += carried[i]!;
  const radii = carried.map((twigs) => tree.twig * lerp(0.55, 1, growth) * twigs ** tree.thicken * lerp(1, 1.1 + 0.6 * (twigs / carried[0]!) ** 0.7, elder));
  const thickest = radii[0]!;

  const next = nodes.map(() => -1);
  nodes.forEach(({ parent, trunk: main, carries }, i) => {
    if (parent < 0) return;
    const best = nodes[next[parent]!];
    if (!best || (!best.trunk && (main || carries > best.carries))) next[parent] = i;
  });

  const middle = targets.reduce((sum, { at }) => sum + at[1], 0) / targets.length;
  const top = Math.max(...targets.map(({ at }) => at[1]));
  const wide = Math.max(...targets.map(({ at }) => Math.hypot(at[0], at[2])), 0.01);

  // Leans as one from its foot, because wood does not bend with the ground.
  shape.leaf([0, 0, 0], () => {
    nodes.forEach(({ parent }, i) => {
      if (parent >= 0 && next[parent] === i) return;
      const limb = parent < 0 ? [] : [parent];
      for (let at = i; at >= 0; at = next[at]!) limb.push(at);
      const main = parent < 0;
      const path = limb.map((node) => places[node]!);
      const radius = limb.map((node) => radii[node]!);
      // A side branch leaves the limb with a slight collar.
      if (!main) radius[0] = Math.min(radius[0]!, radius[1]! * 1.35);
      if (radius[1]! < 1e-5) return;
      drawLimb(shape, tree, path, radius, main, thickest, seed, elder);
      if (main) tree.extras?.(shape, path, radius, createRandom(deriveSeed(seed, 1)));
    });

    ends.forEach((end, i) => {
      const { born, parent } = nodes[end]!;
      const age = ease(born + 0.04, born + UNFOLD, growth);
      if (age <= 0) return;
      const { at, size: reach } = targets[i]!;
      const high = clamp((at[1] - middle) / (top - middle || 1), -1, 1);
      tree.leaves(
        shape,
        {
          at: places[end]!,
          size: reach * spread * lerp(0.55, 1, growth) * lerp(0.3, 1, age),
          out: unit(subtract(nodes[end]!.at, nodes[parent]!.at)),
          age,
          light: clamp(0.35 + high * 0.35 + (Math.hypot(at[0], at[2]) / wide) * 0.4),
          growth,
          tint,
        },
        createRandom(deriveSeed(seed, i + 2)),
      );
    });
  });
  return shape.build();
}

/** Joins every target to the trunk or to a branch that is already there. */
function branch(tree: Tree, trunk: readonly Vec3[], targets: readonly Target[], random: Random) {
  const nodes: Node[] = trunk.map((at, i) => ({ at, parent: i - 1, born: -1, trunk: true, carries: 0 }));
  const bare = Math.floor(tree.bare * (trunk.length - 1));
  const fork = trunk.at(-1)!;
  const ends: number[] = [];
  // Those nearest the trunk come first, so that the ones further out can branch off them.
  const order = targets.map((_, i) => i).sort((a, b) => distance(targets[a]!.at, fork) - distance(targets[b]!.at, fork));
  // A few are there from the start, spread over the crown, and the rest follow one by one.
  const born = targets.map((_, i) => lerp(-0.42, 0.46, ((i * 0.618034 + 0.1) % 1) ** 0.8));

  for (const target of order) {
    const { at } = targets[target]!;
    let [from, least] = [bare, Infinity];
    for (let i = bare; i < nodes.length; i++) {
      const way = subtract(at, nodes[i]!.at);
      const length = Math.hypot(...way);
      const rises = Math.atan2(way[1], Math.hypot(way[0], way[2]));
      const cost = length * (1 + (tree.strict ?? 1.6) * Math.abs(rises - tree.rise));
      if (cost < least) [from, least] = [i, cost];
    }
    const start = nodes[from]!;
    const before = nodes[start.parent];
    const way = subtract(at, start.at);
    const length = Math.hypot(...way);
    const onwards = before ? unit(subtract(start.at, before.at)) : UP;
    const pull = along(scale(add(scale(onwards, length), way), 0.25), UP, tree.bow * length);
    const steps = length > 0.16 ? 4 : length > 0.07 ? 3 : 2;
    let parent = from;
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const smooth = add(scale(pull, 2 * t * (1 - t)), scale(way, t * t));
      const stray = step < steps ? tree.crooked * length : 0;
      const jitter: Vec3 = [between(random, -stray, stray), between(random, -stray, stray), between(random, -stray, stray)];
      nodes.push({ at: add(add(start.at, smooth), jitter), parent, born: born[target]!, trunk: false, carries: 0 });
      parent = nodes.length - 1;
    }
    ends[target] = parent;
  }
  for (const end of ends) nodes[end]!.carries = 1;
  for (let i = nodes.length - 1; i > 0; i--) {
    const above = nodes[i]!;
    const below = nodes[above.parent]!;
    below.carries += above.carries;
    below.born = Math.min(below.born, above.born);
  }
  return { nodes, ends };
}

const distance = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));

/** Like `tube`, with bark that can change around the limb as well as along it. */
function drawLimb(
  shape: ShapeBuilder,
  tree: Tree,
  path: readonly Vec3[],
  radius: readonly number[],
  trunk: boolean,
  thickest: number,
  seed: number,
  elder: number,
): void {
  const thick = radius[1]! / thickest;
  const sides = trunk ? (tree.sides ?? 8) : thick > 0.4 ? 6 : thick > 0.2 ? 4 : 3;
  let side: Vec3 | undefined;
  const rings = path.map((at, i) => {
    const forward = unit(subtract(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
    const kept: Vec3 = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    side = kept;
    const up = cross(kept, forward);
    return Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2;
      const out = add(scale(kept, Math.cos(angle)), scale(up, Math.sin(angle)));
      const place = { t: i / (path.length - 1), angle, thick: clamp(radius[i]! / thickest), trunk };
      return { place, out, point: along(at, out, radius[i]! * (tree.girth?.(place, seed) ?? 1)) };
    });
  });
  const facing = (i: number, s: number): Vec3 => {
    const { out } = rings[i]![s]!;
    if (!trunk || !tree.carved) return out;
    const rise = subtract(rings[Math.min(i + 1, rings.length - 1)]![s]!.point, rings[Math.max(i - 1, 0)]![s]!.point);
    const round = subtract(rings[i]![(s + 1) % sides]!.point, rings[i]![(s + sides - 1) % sides]!.point);
    const normal = unit(cross(rise, round));
    return dot(normal, out) > 0 ? normal : out;
  };
  let below: number[] = [];
  rings.forEach((points, i) => {
    const ring = points.map(({ place, point }, s) => {
      const bark = tree.bark({ ...place, at: point }, seed);
      if (elder === 0 || !trunk || !tree.mossy) return shape.vertex(point, facing(i, s), bark);
      const patch = noise(seed + 3, point[0] * 34, point[1] * 16, point[2] * 34);
      return shape.vertex(point, facing(i, s), mix(bark, MOSS, 0.85 * ease(0.3, 0.62, patch + 0.35 - point[1] / (0.42 * elder))));
    });
    for (let s = 0; s < below.length; s++) {
      const beside = (s + 1) % sides;
      shape.triangle(below[s]!, ring[s]!, below[beside]!);
      shape.triangle(below[beside]!, ring[s]!, ring[beside]!);
    }
    below = ring;
  });
}

/** Roots that spread where the trunk meets the ground. */
export function rootFlare(t: number, angle: number, turn: number, reach: number): number {
  const low = clamp(1 - t / 0.22) ** 2;
  return 1 + low * reach * (0.65 + 0.35 * Math.cos(angle * 4 + turn) + 0.25 * Math.cos(angle * 3 - turn));
}

/** One leaf's place in a bunch. */
export interface Spot {
  at: Vec3;
  /** Straight out of the bunch, which is also the way it is shaded. */
  out: Vec3;
  /** Along the surface of the bunch, away from its middle. */
  forward: Vec3;
  /** 0 at the bottom and inside, 1 at the top and outside. */
  light: number;
  /** From 0 to 1. The leaves of a bunch open one after another. */
  open: number;
  index: number;
}

/** Spreads leaves over a low dome, `flat` times as high as it is wide. With a `depth` of 1 they fill it, and with 0 they only cover it. */
export function scatter(bunch: Bunch, count: number, flat: number, depth: number, random: Random, draw: (spot: Spot) => void): void {
  const turn = random() * Math.PI * 2;
  for (let index = 0; index < count; index++) {
    const r = Math.sqrt((index + 0.5) / count) * between(random, 0.88, 1.06);
    const angle = turn + index * GOLDEN + between(random, -0.3, 0.3);
    const deep = random() ** 1.5 * depth;
    const open = ease(0, 0.6, bunch.age - (((index * 0.618034) % 1) * 0.4));
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const dome = Math.sqrt(Math.max(1 - r * r, 0));
    const y = flat * lerp(dome, -0.35, deep);
    if (open <= 0) continue;
    draw({
      at: along(bunch.at, [x * r, y, z * r], bunch.size),
      out: unit([x * r * 0.8, 0.35 + dome * 0.6, z * r * 0.8]),
      forward: [x, 0, z],
      light: clamp(0.25 + 0.75 * (1 - deep)) * lerp(0.75, 1, r),
      open,
      index,
    });
  }
}

/** A triangle that faces the way it is shaded. Leaves are thin, so any other way round would light the wrong side. */
export function facet(shape: ShapeBuilder, a: Vec3, b: Vec3, c: Vec3, normal: Vec3, colorA: Vec3, colorB: Vec3, colorC: Vec3, glow = 0): void {
  const [i, j, k] = [shape.vertex(a, normal, colorA, glow), shape.vertex(b, normal, colorB, glow), shape.vertex(c, normal, colorC, glow)];
  if (dot(cross(subtract(b, a), subtract(c, a)), normal) >= 0) shape.triangle(i, j, k);
  else shape.triangle(i, k, j);
}

/** A direction near `forward` and across `face`, turned by an angle around it. */
export function turned(forward: Vec3, face: Vec3, angle: number): Vec3 {
  const flat = unit(along(forward, face, -dot(forward, face)));
  return add(scale(flat, Math.cos(angle)), scale(cross(face, flat), Math.sin(angle)));
}

/** A direction somewhere around this one. */
export const stray = (direction: Vec3, by: number, random: Random): Vec3 =>
  unit(add(direction, [between(random, -by, by), between(random, -by, by), between(random, -by, by)]));

/** Shades a leaf as part of its bunch, and still a little by the way it lies. */
export const shading = (out: Vec3, face: Vec3): Vec3 => add(add(out, scale(face, 0.55)), [0, 0.35, 0]);

/** A small oval leaf, folded along its middle. */
export function leaflet(shape: ShapeBuilder, at: Vec3, forward: Vec3, face: Vec3, out: Vec3, long: number, wide: number, base: Vec3, tip: Vec3): void {
  const side = cross(face, forward);
  const middle = along(at, forward, long * 0.42);
  const end = along(along(at, forward, long), face, -long * 0.15);
  const normal = shading(out, face);
  const half = mix(base, tip, 0.5);
  for (const hand of [-1, 1]) {
    const edge = along(along(middle, side, hand * wide), face, wide * 0.35);
    facet(shape, at, edge, end, along(normal, side, -hand * 0.3), base, half, tip);
  }
}

/** The finest twigs, as a flat thread. They are too thin for anyone to see that they are not round. */
export function thread(shape: ShapeBuilder, path: readonly Vec3[], width: number, color: Vec3): void {
  for (let i = 1; i < path.length; i++) {
    const [from, to] = [path[i - 1]!, path[i]!];
    const side = scale(sideOf(unit(subtract(to, from))), width);
    facet(shape, along(from, side, -1), along(from, side, 1), along(to, side, 0.6), UP, color, color, color);
    facet(shape, along(from, side, -1), along(to, side, 0.6), along(to, side, -0.6), UP, color, color, color);
  }
}
