import { DAY_MS } from "../growth";
import { createRandom, deriveSeed } from "../random";
import { add, along, between, clamp, cross, dot, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "../shapes/kit";
import { linear, mix, noise, ShapeBuilder, type Shape, type Vec3 } from "../shapes/shape";
import { leaflet, rootFlare, stray } from "../shapes/tree";
import { forwardAt, passed, pointAt, radiusAt, STEP, type Limb } from "./tree";

const [CRACK, BARK, PALE] = [linear("#4a3d34"), linear("#8b7a6a"), linear("#b3a392")];
const TWIG = linear("#74643f");
const [FRESH, HEALED] = [linear("#ecd3a0"), linear("#6d5d50")];
const COPPER = linear("#b8683a");
const [YOUNG, YOUNG_TIP] = [linear("#8fae3f"), linear("#c3d267")];
const [DEEP, DEEP_TIP] = [linear("#45682f"), linear("#82a552")];

/** By order, the part of a limb that carries no leaves, and the corners around it. */
const BARE = [0.86, 0.5, 0.12, 0] as const;
const SIDES = [14, 7, 4, 3] as const;
/** The space between leaves, and how long one is. */
const APART = 0.0088;
const LEAF = 0.05;
/** Thick limbs carry leaves only while their wood is this young, in days. */
const BARES = 14;

export interface BonsaiShape extends Shape {
  /** For each vertex, its limb's place in the list and how far along that it is. */
  owner: Uint16Array;
  along: Float32Array;
}

/** The tree as it looks at this age. */
export function bonsaiShape(limbs: readonly Limb[], seed: number, now: number): BonsaiShape {
  const shape = new ShapeBuilder();
  const owner: number[] = [];
  const places: number[] = [];
  const middle = crownOf(limbs);
  limbs.forEach((limb, i) => {
    const own = (s: number) => {
      while (owner.length < shape.size) {
        owner.push(i);
        places.push(s);
      }
    };
    drawWood(shape, limb, seed, now, own);
    if (limb.wiredAt !== undefined) drawWire(shape, limb, now, own);
    drawLeaves(shape, limb, deriveSeed(seed, i), middle, now, own);
  });
  return { ...shape.build(), owner: Uint16Array.from(owner), along: Float32Array.from(places) };
}

/** The middle of the crown and its size, to shade it as one. */
function crownOf(limbs: readonly Limb[]): { at: Vec3; high: number; wide: number } {
  const tips = limbs.filter(({ order }) => order > 0).map(({ path }) => path.at(-1)!);
  if (tips.length === 0) return { at: limbs[0]!.path.at(-1)!, high: 0.1, wide: 0.1 };
  const sum = tips.reduce((a, b) => add(a, b), [0, 0, 0] as Vec3);
  const at = scale(sum, 1 / tips.length);
  return {
    at,
    high: Math.max(0.1, ...tips.map((tip) => Math.abs(tip[1] - at[1]))),
    wide: Math.max(0.1, ...tips.map((tip) => Math.hypot(tip[0] - at[0], tip[2] - at[2]))),
  };
}

function drawWood(shape: ShapeBuilder, limb: Limb, seed: number, now: number, own: (s: number) => void): void {
  const { path, order, length, full, cutAt, finer } = limb;
  const sides = SIDES[order]!;
  const trunk = order === 0 && finer === 0;
  let side: Vec3 | undefined;
  let below: number[] = [];
  let ring: number[] = [];
  let forward: Vec3 = [0, 1, 0];
  const first = path.length <= 2 || order > 1 ? 1 : 0;
  path.forEach((at, i) => {
    const s = Math.min(i * STEP, length);
    // The finest wood needs fewer rings than its path has points.
    if (order === 3 && i > 0 && i < path.length - 1) return;
    forward = unit(subtract(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!));
    const kept: Vec3 = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
    side = kept;
    const up = cross(kept, forward);
    const old = clamp((now - passed(limb, s)) / (25 * DAY_MS));
    // A collar where it leaves the limb it stands on.
    const collar = !trunk && i === 0 ? 1.3 : 1;
    const r = radiusAt(limb, s, now) * collar;
    ring = Array.from({ length: sides }, (_, k) => {
      const angle = (k / sides) * Math.PI * 2;
      const out = add(scale(kept, Math.cos(angle)), scale(up, Math.sin(angle)));
      const uneven = order > 1 ? 1 : lerp(0.88, 1.12, noise(seed, Math.cos(angle) * 2, s * 14, Math.sin(angle) * 2));
      const girth = trunk ? uneven * rootFlare(s / full, angle, seed % 7, 0.85) : uneven;
      const point = along(at, out, r * girth);
      const plate = noise(seed, point[0] * 60, point[1] * 34, point[2] * 60);
      const bark = mix(mix(CRACK, BARK, ease(0.2, 0.5, plate)), PALE, ease(0.55, 0.85, plate));
      return shape.vertex(point, out, mix(TWIG, bark, old * (order > 1 ? 0.6 : 1)));
    });
    for (let k = 0; k < below.length; k++) {
      const beside = (k + 1) % sides;
      shape.triangle(below[k]!, ring[k]!, below[beside]!);
      shape.triangle(below[beside]!, ring[k]!, ring[beside]!);
    }
    below = ring;
    own(s);
  });
  if (cutAt === undefined || order === 3 || first > path.length) return;
  // The cut is pale at first, and slowly heals over.
  const color = mix(FRESH, HEALED, ease(1, 21, (now - cutAt) / DAY_MS));
  const tip = path.at(-1)!;
  const r = radiusAt(limb, length, now);
  const across = cross(side!, forward);
  const hub = shape.vertex(along(tip, forward, r * 0.12), forward, color);
  const rim = Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * Math.PI * 2;
    const out = add(scale(side!, Math.cos(angle)), scale(across, Math.sin(angle)));
    return shape.vertex(along(tip, out, r * 0.93), forward, color);
  });
  rim.forEach((a, k) => shape.triangle(hub, a, rim[(k + 1) % sides]!));
  own(length);
}

/** Copper wire, wound around the part of the limb that was bent. */
function drawWire(shape: ShapeBuilder, limb: Limb, now: number, own: (s: number) => void): void {
  const to = Math.min(limb.length * 0.8, Math.max(limb.full * 0.55, 0.12));
  const pitch = Math.max(radiusAt(limb, 0, now) * 2.6, 0.022);
  const steps = Math.ceil((to / pitch) * 9);
  const thin = clamp(radiusAt(limb, 0, now) * 0.2, 0.0028, 0.006);
  let below: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * to;
    const forward = forwardAt(limb, s);
    const side = sideOf(forward);
    const angle = (s / pitch) * Math.PI * 2;
    const out = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    const at = along(pointAt(limb, s), out, radiusAt(limb, s, now) * 1.08 + thin * 0.6);
    const ring = [out, forward, scale(out, -1), scale(forward, -1)].map((way) => shape.vertex(along(at, way, thin), way, COPPER));
    for (let k = 0; k < below.length; k++) {
      const beside = (k + 1) % 4;
      shape.triangle(below[k]!, ring[k]!, below[beside]!);
      shape.triangle(below[beside]!, ring[k]!, ring[beside]!);
    }
    below = ring;
    own(s);
  }
}

function drawLeaves(shape: ShapeBuilder, limb: Limb, seed: number, crown: ReturnType<typeof crownOf>, now: number, own: (s: number) => void): void {
  const { order, full, length, finer } = limb;
  const random = createRandom(seed);
  // Where a tree is cut again and again, its leaves stay smaller.
  const long = LEAF * lerp(1, 0.62, clamp(finer / 4));
  const start = finer > 0 ? Math.min(BARE[order]!, 0.3) * full : BARE[order]! * full;
  for (let s = (order <= 1 ? 0 : start) + APART / 2, i = 0; s < full; s += APART, i++) {
    const [tilt, wide, bright, late] = [between(random, -0.35, 0.35), between(random, 0.85, 1.15), between(random, 0.82, 1.12), random()];
    if (s > length) break;
    const days = (now - passed(limb, s)) / DAY_MS - late * 0.5;
    if (days <= 0 || (s < start && days > BARES)) continue;
    const at = pointAt(limb, s);
    const forward = forwardAt(limb, s);
    // On both sides of a branch, and all around a trunk.
    const angle = order === 0 ? i * GOLDEN : i % 2 === 0 ? 0 : Math.PI;
    const side = sideOf(forward);
    const away = add(scale(side, Math.cos(angle)), scale(cross(side, forward), Math.sin(angle)));
    const way = stray(unit(add(add(scale(forward, 0.6), scale(away, 0.8)), [0, 0.1 + tilt, 0])), 0.18, random);
    const face = unit(along([0, 1, 0], way, -way[1]));
    // Out of the crown, which shades it as one soft body.
    const out = unit([(at[0] - crown.at[0]) / crown.wide, (at[1] - crown.at[1]) / crown.high + 0.25, (at[2] - crown.at[2]) / crown.wide]);
    const inside = Math.hypot((at[0] - crown.at[0]) / crown.wide, (at[1] - crown.at[1]) / crown.high, (at[2] - crown.at[2]) / crown.wide);
    const light = lerp(0.55, 1.08, clamp(inside * 0.75 + ((at[1] - crown.at[1]) / crown.high) * 0.3)) * bright;
    const old = ease(2, 12, days);
    const size = long * ease(-0.4, 3.5, days) * wide * (s < start ? 1 - ease(BARES - 5, BARES, days) : 1);
    leaflet(shape, along(at, way, radiusAt(limb, s, now)), way, face, out, size, size * 0.3, scale(mix(YOUNG, DEEP, old), light), scale(mix(YOUNG_TIP, DEEP_TIP, old), light));
    own(s);
  }
}
