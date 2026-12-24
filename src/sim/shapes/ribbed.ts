import { createRandom, deriveSeed } from "../random";
import { add, along, between, blade, clamp, cross, dot, ease, lathe, lerp, scale, sideOf, subtract, unit } from "./kit";
import { skin } from "./flesh";
import { linear, mix, type ShapeBuilder, type Vec3 } from "./shape";

/** Cactus stems: ribs with a row of spines along each crest. */
export interface Ribbed {
  /** The middle of the stem and its radius there, from the bottom to the top, where the radius is 0. */
  spine: readonly (readonly [at: Vec3, radius: number])[];
  ribs: number;
  /** Corners for each rib. Two are enough on a thin stem, and four give a sharp crest between round flanks. */
  corners: 2 | 3 | 4;
  /** How deep the valleys are, as a share of the radius. */
  depth: number;
  valley: Vec3;
  crest: Vec3;
  /** At the growing tip. */
  young: Vec3;
  /** How far the young colour reaches down from the tip. */
  fresh: number;
  /** How far up from the ground its skin has turned to cork. */
  cork?: number;
  spines: {
    /** Between two bunches along a rib. */
    apart: number;
    each: number;
    length: number;
    width: number;
    color: Vec3;
    /** On the newest ones at the tip. */
    newest: Vec3;
  };
}

const CORK = linear("#8d7a60");

/** A stem that grows at its tip. Bunches of spines are made there and stay with the skin around them as it moves down. */
export function ribbed(shape: ShapeBuilder, seed: number, r: Ribbed): void {
  const { spine, ribs, corners, depth, spines } = r;
  const count = ribs * corners;
  const turn = createRandom(seed)() * Math.PI * 2;
  let side: Vec3 | undefined;
  /** How far the skin is from the tip at each ring. */
  const down: number[] = new Array<number>(spine.length).fill(0);
  for (let i = spine.length - 2; i >= 0; i--) {
    const [[at, radius], [above, narrower]] = [spine[i]!, spine[i + 1]!];
    down[i] = down[i + 1]! + Math.hypot(Math.hypot(...subtract(above, at)), radius - narrower);
  }
  const rings = spine.map(([at, radius], i) => {
    const forward = unit(subtract(spine[Math.min(i + 1, spine.length - 1)]![0], spine[Math.max(i - 1, 0)]![0]));
    // Carried along from ring to ring, so that the ribs never twist.
    const right: Vec3 = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    side = right;
    if (i === spine.length - 1) return [at];
    const front = cross(right, forward);
    return Array.from({ length: count }, (_, s) => {
      const angle = turn + (s / count) * Math.PI * 2;
      const rib = radius * (1 - depth * valleyAt(s, corners));
      return along(along(at, right, Math.cos(angle) * rib), front, Math.sin(angle) * rib);
    });
  });
  const total = down[0]!;
  skin(shape, rings, (i, s) => {
    const base = mix(r.crest, r.valley, valleyAt(s, corners));
    const lit = mix(base, r.young, 0.8 * (1 - ease(0, r.fresh, down[i]!)));
    // Old skin near the ground is duller.
    const old = mix(lit, r.valley, 0.6 * ease(total * 0.7, total, down[i]!));
    if (!r.cork) return old;
    const [, y] = rings[i]![s % rings[i]!.length]!;
    return mix(old, mix(CORK, r.valley, 0.55 * valleyAt(s, corners)), 0.9 * (1 - ease(r.cork * 0.35, r.cork, y)));
  });

  for (let rib = 0; rib < ribs; rib++) {
    // Counted from the oldest at the foot, so that each keeps its place while new ones are born at the tip.
    for (let k = 0; ; k++) {
      // Every other rib is half a step behind, as the bunches spiral up.
      const from = total - (k + (rib % 2) * 0.5) * spines.apart;
      if (from <= 0) break;
      const random = createRandom(deriveSeed(seed, 1000 + rib * 100 + k));
      let i = spine.length - 2;
      while (i > 0 && down[i]! < from) i--;
      const t = clamp((down[i]! - from) / (down[i]! - down[i + 1]!));
      const corner = rib * corners;
      const [low, high] = [rings[i]![corner]!, rings[i + 1]![rings[i + 1]!.length === 1 ? 0 : corner]!];
      const at = add(scale(low, 1 - t), scale(high, t));
      // None under the ground, and none that pop up from it.
      const shown = ease(0, 0.015, at[1]) * ease(0, spines.apart * 2.5, from);
      if (shown <= 0) continue;
      const rise = unit(subtract(high, low));
      const middle = add(scale(spine[i]![0], 1 - t), scale(spine[i + 1]![0], t));
      const outward = subtract(at, middle);
      const out = unit(along(outward, rise, -dot(outward, rise)));
      const across = cross(rise, out);
      const color = mix(spines.newest, spines.color, ease(0, spines.apart * 4, from));
      const start = random() * Math.PI * 2;
      for (let n = 0; n < spines.each; n++) {
        // They spread like a star, and the first one points straight out.
        const around = start + (n / Math.max(spines.each - 1, 1)) * Math.PI * 2 + between(random, -0.3, 0.3);
        const flat = n === 0 ? 0.25 : between(random, 0.8, 1.25);
        const star = add(scale(across, Math.cos(around)), scale(rise, Math.sin(around)));
        const points = unit(add(scale(out, Math.cos(flat)), scale(star, Math.sin(flat))));
        const length = spines.length * between(random, 0.75, 1.15) * (n === 0 ? 1.15 : 0.9) * shown;
        addSpine(shape, along(at, out, -0.002), points, out, length, spines.width, color);
      }
    }
  }
}

/** 0 on a crest and 1 at the bottom of a valley. */
function valleyAt(corner: number, corners: number): number {
  const at = (corner % corners) / corners;
  // Flanks are fuller than a straight line, so that the ribs look swollen.
  return Math.min(at, 1 - at) === 0 ? 0 : corners === 4 && at !== 0.5 ? 0.42 : 1;
}

/** One thin triangle. Its normal is that of the skin under it, so a bunch is lit as one. */
function addSpine(shape: ShapeBuilder, at: Vec3, points: Vec3, out: Vec3, length: number, width: number, color: Vec3): void {
  const across = unit(cross(points, along(out, [0.31, 0.17, 0.23], 1)));
  const normal = add(out, [0, 0.5, 0]);
  const [a, b] = [along(at, across, -width), along(at, across, width)].map((p) => shape.vertex(p, normal, scale(color, 0.72)));
  const tip = shape.vertex(along(at, points, length), normal, color);
  const upward = dot(cross(across, points), normal) > 0;
  if (upward) shape.triangle(a!, b!, tip);
  else shape.triangle(b!, a!, tip);
}

interface Flower {
  petals: number;
  size: number;
  /** From a bud at 0 to wide open at 1. */
  open: number;
  inner: Vec3;
  outer: Vec3;
  heart: Vec3;
}

/** A cactus flower: two rounds of petals on a short tube, around a pale heart. */
export function cactusFlower(shape: ShapeBuilder, random: () => number, at: Vec3, up: Vec3, f: Flower): void {
  const axis = unit(up);
  const right = sideOf(axis);
  const front = cross(right, axis);
  const turn = random() * Math.PI * 2;
  for (let i = 0; i < f.petals; i++) {
    const inside = i % 2;
    const angle = turn + (i / f.petals) * Math.PI * 2;
    const away = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
    const spread = lerp(0.12, inside ? 0.65 : 1.05, f.open) + between(random, -0.08, 0.08);
    const long = f.size * (inside ? 0.9 : 1);
    const path = [0, 0.55, 1].map((t) =>
      along(along(at, axis, long * t * Math.cos(spread * (0.5 + t * 0.5))), away, long * (0.12 + t * Math.sin(spread * (0.5 + t * 0.5)))),
    );
    blade(shape, path, {
      side: cross(away, axis),
      width: (t) => f.size * (t < 0.3 ? 0.1 : 0.17),
      fold: 0.25,
      soften: scale(axis, 0.2),
      color: (t) => mix(f.inner, f.outer, t),
    });
  }
  lathe(shape, at, [[f.size * 0.16, 0], [f.size * 0.17, f.size * 0.4], [0, f.size * 0.5]], { sides: 5, up: axis, color: (t) => scale(f.heart, lerp(0.7, 1, t)) });
}

/**
 * The spine of a stem of even thickness with a round top. `at` gives the point
 * this far along it. A `crowd` above 1 puts more rows at the start, for a stem that bends there.
 */
export function column(at: (distance: number) => Vec3, length: number, thickness: (distance: number) => number, rows: number, crowd = 1): Ribbed["spine"] {
  const dome = Math.min(thickness(length), length);
  const straight = Array.from({ length: rows }, (_, i) => (length - dome) * (i / rows) ** crowd);
  const round = DOME.map((angle) => length - dome + dome * Math.sin(angle));
  return [
    ...straight.map((d) => [at(d), thickness(d)] as const),
    ...round.map((d, i) => [at(d), i === DOME.length - 1 ? 0 : thickness(length) * Math.cos(DOME[i]!)] as const),
  ];
}

const DOME = [0, 0.45, 0.85, 1.2, Math.PI / 2];
