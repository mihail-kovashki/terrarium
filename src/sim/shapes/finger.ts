import { add, along, cross, dot, scale, sideOf, subtract, unit } from "./kit";
import type { ShapeBuilder, Vec3 } from "./shape";

interface FingerOptions {
  /** At each point of the path. The tip closes over the last one by itself. */
  radius(t: number, i: number): number;
  color(t: number, i: number): Vec3;
  sides: number;
}

/** A soft round body along a path, open where it starts and with a rounded end, such as a tentacle or a coral branch. */
export function finger(shape: ShapeBuilder, path: readonly Vec3[], { radius, color, sides }: FingerOptions): void {
  const last = path.length - 1;
  const ahead = unit(subtract(path[last]!, path[last - 1]!));
  const end = radius(1, last);
  let side = sideOf(unit(subtract(path[1]!, path[0]!)));
  let below: number[] = [];
  const ring = (at: Vec3, forward: Vec3, r: number, tilt: number, c: Vec3) => {
    side = unit(along(side, forward, -dot(side, forward)));
    const up = cross(side, forward);
    const row = Array.from({ length: sides }, (_, s) => {
      const angle = (s / sides) * Math.PI * 2;
      const out = add(scale(side, Math.cos(angle)), scale(up, Math.sin(angle)));
      return shape.vertex(along(at, out, r), along(out, forward, tilt), c);
    });
    below.forEach((corner, s) => {
      const next = (s + 1) % sides;
      shape.triangle(corner, row[s]!, below[next]!);
      shape.triangle(below[next]!, row[s]!, row[next]!);
    });
    below = row;
  };
  path.forEach((at, i) => {
    const forward = unit(subtract(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
    ring(at, forward, radius(i / last, i), i === last ? 0.25 : 0, color(i / last, i));
  });
  ring(along(path[last]!, ahead, end * 0.7), ahead, end * 0.68, 1, color(1, last));
  const pole = shape.vertex(along(path[last]!, ahead, end), ahead, color(1, last));
  below.forEach((corner, s) => shape.triangle(corner, pole, below[(s + 1) % sides]!));
}
