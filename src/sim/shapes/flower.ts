import { add, along, cross, dot, ease, GOLDEN, lerp, scale, sideOf, subtract, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

/** Small parts that flowering plants share. They are made of very few triangles, because a plant has hundreds of them. */

/** How big a part is at this age, as a share of its full size. It swells from nothing to `young` quickly, and then grows slowly. */
export const swell = (age: number, young: number): number => lerp(young, 1, age) * ease(0, 0.2, age);

/** One triangle, wound to agree with its normals whichever way its corners were given. */
export function facet(shape: ShapeBuilder, corners: readonly [Vec3, Vec3, Vec3], indices: readonly [number, number, number], out: Vec3): void {
  const [a, b, c] = corners;
  if (dot(cross(subtract(b, a), subtract(c, a)), out) > 0) shape.triangle(...indices);
  else shape.triangle(indices[0], indices[2], indices[1]);
}

interface ScaleOptions {
  length: number;
  /** Half its width at the widest place, and how far along that is. */
  width: number;
  widest?: number;
  /** How far its ridge stands up, as a share of its width. */
  ridge?: number;
  root: Vec3;
  edge: Vec3;
  tip: Vec3;
  /** Added to every normal, as for a blade. */
  soften?: Vec3;
  glow?: number;
}

/** The smallest leaf, bud or petal there is: two triangles with a ridge between them. `up` is the way its upper side faces. */
export function flake(shape: ShapeBuilder, at: Vec3, towards: Vec3, up: Vec3, options: ScaleOptions): void {
  const { length, width, widest = 0.5, ridge = 0.6, root, edge, tip, soften = [0, 0, 0], glow = 0 } = options;
  const forward = unit(towards);
  const across = unit(cross(forward, up));
  const face = cross(across, forward);
  const end = along(at, forward, length);
  const middle = along(along(at, forward, length * widest), face, -width * ridge);
  const [left, right] = [along(middle, across, -width), along(middle, across, width)];
  const normal = add(face, soften);
  const from = shape.vertex(at, normal, root, glow);
  const to = shape.vertex(end, normal, tip, glow);
  const l = shape.vertex(left, along(normal, across, -0.6), edge, glow);
  const r = shape.vertex(right, along(normal, across, 0.6), edge, glow);
  facet(shape, [at, left, end], [from, l, to], face);
  facet(shape, [at, end, right], [from, to, r], face);
}

/** Directions spread evenly over a ball around `up`, from its top down to `lowest`, which is -1 at the bottom. */
export function overBall(count: number, up: Vec3, lowest: number, visit: (out: Vec3, height: number, i: number) => void): void {
  const axis = unit(up);
  const right = sideOf(axis);
  const front = cross(right, axis);
  for (let i = 0; i < count; i++) {
    const height = 1 - ((i + 0.5) / count) * (1 - lowest);
    const level = Math.sqrt(1 - height * height);
    const angle = i * GOLDEN;
    const out = add(add(scale(right, Math.cos(angle) * level), scale(front, Math.sin(angle) * level)), scale(axis, height));
    visit(out, height, i);
  }
}

interface FloretOptions {
  size: number;
  petals?: number;
  /** How far its petals reach forward, as a share of its size. 0 is flat. */
  cup?: number;
  spin: number;
  eye: Vec3;
  rim: Vec3;
  soften?: Vec3;
  glow?: number;
}

/** A tiny open flower facing `out`, with one triangle for each petal. */
export function floret(shape: ShapeBuilder, at: Vec3, out: Vec3, options: FloretOptions): void {
  const { size, petals = 5, cup = 0.35, spin, eye, rim, soften = [0, 0, 0], glow = 0 } = options;
  const right = sideOf(out);
  const front = cross(right, out);
  const middle = shape.vertex(at, add(out, soften), eye, glow);
  const point = (angle: number): readonly [Vec3, number] => {
    const level = add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
    const place = along(along(at, level, size), out, size * cup);
    return [place, shape.vertex(place, add(along(out, level, -cup * 0.6), soften), rim, glow)];
  };
  for (let p = 0; p < petals; p++) {
    const angle = spin + (p / petals) * Math.PI * 2;
    // A narrow gap is left on both sides, so that the petals can be told apart.
    const [left, l] = point(angle - (0.82 * Math.PI) / petals);
    const [far, f] = point(angle + (0.82 * Math.PI) / petals);
    facet(shape, [at, left, far], [middle, l, f], out);
  }
}
