import type { ShapeBuilder, Vec3 } from "./shape";
import { add, cross, subtract, unit } from "./kit";

interface SheetOptions {
  color(row: number, column: number): Vec3;
  /** Added to every normal, to shade a cluster softly as one. */
  soften?: Vec3;
  /** The last column lies on the first, as around a round leaf. */
  closed?: boolean;
  glow?: number;
}

/**
 * A curved leaf or petal through rows of points, for shapes too wavy or cupped
 * for `blade`. Its front is the side from which columns run to the right when
 * rows run up. No two neighbouring points may be the same.
 */
export function sheet(shape: ShapeBuilder, rows: readonly (readonly Vec3[])[], options: SheetOptions): void {
  const { color, soften = [0, 0, 0], closed = false, glow = 0 } = options;
  const last = rows[0]!.length - 1;
  const vertices = rows.flatMap((row, i) =>
    row.map((at, j) => {
      const [left, right] = closed && j % last === 0 ? [last - 1, 1] : [Math.max(j - 1, 0), Math.min(j + 1, last)];
      const across = subtract(row[right]!, row[left]!);
      const up = subtract(rows[Math.min(i + 1, rows.length - 1)]![j]!, rows[Math.max(i - 1, 0)]![j]!);
      return shape.vertex(at, add(unit(cross(across, up)), soften), color(i, j), glow);
    }),
  );
  shape.grid(vertices, last + 1);
}
