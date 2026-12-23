import { add, along, cross, scale, sideOf, unit } from "./kit";
import type { Vec3 } from "./shape";

/** Where a broad leaf or petal is attached and how it is bent. Its own measures are x across it and y along it. */
export interface Bent {
  at: Vec3;
  /** Which way it sets off from where it is attached. */
  forward: Vec3;
  /** Roughly which way its upper side faces. Straight up when left out. */
  up?: Vec3;
  /** How far it turns down for each unit along it, in radians. Negative turns it up. */
  curl?: number;
  /** How far it turns up for each unit across it, in radians. A lot of it rolls the leaf into a tube. */
  roll?: number;
  /** How far the sides rise from a crease along the middle, as a slope. */
  fold?: number;
}

export interface Spot {
  at: Vec3;
  normal: Vec3;
  /** The direction along the leaf here, for tilting the normal between two veins. */
  forward: Vec3;
}

/**
 * Bends flat leaves into place, so that an outline can be drawn on paper first.
 * Vertices given to `ShapeBuilder.grid` go across in rows from base to tip.
 */
export function sheet({ at, forward, up, curl = 0, roll = 0, fold = 0 }: Bent): (x: number, y: number) => Spot {
  const ahead = unit(forward);
  const side = up ? unit(cross(ahead, up)) : sideOf(ahead);
  const face = cross(side, ahead);
  return (x, y) => {
    const turned = curl * y;
    const [c, s] = [Math.cos(turned), Math.sin(turned)];
    const [reach, drop] = Math.abs(curl) < 1e-3 ? [y, 0] : [s / curl, (1 - c) / curl];
    const here = add(scale(ahead, c), scale(face, -s));
    const over = add(scale(face, c), scale(ahead, s));
    const [rc, rs] = [Math.cos(roll * x), Math.sin(roll * x)];
    const [wide, high] = Math.abs(roll) < 1e-3 ? [x, 0] : [rs / roll, (1 - rc) / roll];
    const spine = along(along(at, ahead, reach), face, -drop);
    return {
      at: along(along(spine, side, wide), over, high + Math.abs(x) * fold),
      normal: along(scale(over, rc), side, -rs - Math.sign(x) * fold),
      forward: here,
    };
  };
}
