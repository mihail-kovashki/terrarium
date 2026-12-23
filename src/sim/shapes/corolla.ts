import { add, along, cross, scale, sideOf } from "./kit";
import { sheet } from "./sheet";
import type { ShapeBuilder, Vec3 } from "./shape";

/** Turns an angle into a direction straight out from the axis `up`. */
export function around(up: Vec3): (angle: number) => Vec3 {
  const right = sideOf(up);
  const front = cross(right, up);
  return (angle) => add(scale(right, Math.cos(angle)), scale(front, Math.sin(angle)));
}

interface PetalOptions {
  length: number;
  /** Half its width at each point from base to tip. It may be narrow at the ends, but never nothing. */
  width(t: number): number;
  /** How far it leans away from the axis at each point: 0 is along it, and π / 2 straight out. */
  lean(t: number): number;
  /** How far its sides curl in towards the axis, as a share of its width. */
  cup?: number;
  /** How far the corners of its rim are drawn back, as a share of its width, for a petal that ends broad and round. */
  round?: number;
  /** How far from the axis it is attached. */
  from?: number;
  steps?: number;
  /** Points across it, an odd number so that one runs down the middle. */
  columns?: number;
  /** `edge` runs from -1 to 1 across the petal. */
  color(t: number, edge: number): Vec3;
  soften?: Vec3;
  glow?: number;
}

/** One broad petal of a goblet or a bowl, attached at `at` and leaning away from the axis `up` towards `out`. */
export function petal(shape: ShapeBuilder, at: Vec3, up: Vec3, out: Vec3, options: PetalOptions): void {
  const { length, width, lean, cup = 0, round = 0, from = 0, steps = 4, columns = 5, color, soften, glow } = options;
  const side = cross(out, up);
  const rows: Vec3[][] = [];
  let middle = along(at, out, from);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (i > 0) {
      const angle = lean(t - 0.5 / steps);
      middle = along(along(middle, out, (Math.sin(angle) * length) / steps), up, (Math.cos(angle) * length) / steps);
    }
    const forward = add(scale(out, Math.sin(lean(t))), scale(up, Math.cos(lean(t))));
    const inward = add(scale(out, -Math.cos(lean(t))), scale(up, Math.sin(lean(t))));
    const w = width(t);
    rows.push(
      Array.from({ length: columns }, (_, c) => {
        const u = (c / (columns - 1)) * 2 - 1;
        return along(along(along(middle, side, u * w), inward, u * u * w * cup), forward, -u * u * w * round * t);
      }),
    );
  }
  sheet(shape, rows, {
    color: (row, column) => color(row / steps, (column / (columns - 1)) * 2 - 1),
    ...(soften && { soften }),
    ...(glow && { glow }),
  });
}
