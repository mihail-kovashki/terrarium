import { along, cross, dot, sideOf, subtract, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

interface StrandOptions {
  /** Half the width at each point from base to tip. It always ends in a point. */
  width(t: number): number;
  color(t: number): Vec3;
  /** Which way is across it. Level when left out. */
  side?: Vec3;
  /** Added to every normal, to shade a cluster softly as one. */
  soften?: Vec3;
  glow?: number;
}

/** Half of what lies between its two faces. */
const THIN = 0.00012;

/**
 * A flat thread along these points, for hairs, rays and leaves too fine to show
 * the crease of a `blade`. It has a face on each side, so that both can lean
 * towards the light. The back of a single sheet would lean away from it, and
 * among so many threads those would stand out as dark lines.
 */
export function strand(shape: ShapeBuilder, path: readonly Vec3[], { width, color, side, soften = [0, 0, 0], glow = 0 }: StrandOptions): void {
  const last = path.length - 1;
  for (const front of [1, -1]) {
    let below: number[] = [];
    path.forEach((at, i) => {
      const t = i / last;
      const forward = unit(subtract(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
      const across = side ? unit(along(side, forward, -dot(side, forward))) : sideOf(forward);
      const face = cross(across, forward);
      const edges = i === last ? [0] : [-front, front];
      const row = edges.map((edge) =>
        shape.vertex(along(along(at, across, edge * width(t)), face, front * THIN), along(soften, face, front), color(t), glow),
      );
      if (below.length) shape.triangle(below[0]!, below[1]!, row[0]!);
      if (below.length && row.length > 1) shape.triangle(below[1]!, row[1]!, row[0]!);
      below = row;
    });
  }
}
