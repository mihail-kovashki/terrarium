import type { Shape } from "../sim/shapes/shape";

/** What a fresh leaf has more of than a grown one, in red, green and blue. */
const LIGHTER = [1.65, 1.6, 0.9] as const;
const PALER = [0.022, 0.04, 0.004] as const;

/**
 * The same shape with the light, warm green of leaves that have just come out,
 * for an amount from 0 to 1. Only what is green changes, so petals, bark and red leaves keep their colors.
 */
export function withFreshLeaves(shape: Shape, amount: number): Shape {
  if (amount <= 0) return shape;
  const colors = shape.colors.slice();
  for (let i = 0; i < colors.length; i += 3) {
    const [red, green, blue] = [colors[i]!, colors[i + 1]!, colors[i + 2]!];
    const greenness = green > 0 ? Math.min(Math.max((green - Math.max(red, blue)) / green, 0) * 3, 1) : 0;
    const part = greenness * amount;
    for (let c = 0; c < 3; c++) {
      const now = colors[i + c]!;
      colors[i + c] = Math.min(now + (now * LIGHTER[c]! + PALER[c]! - now) * part, 1);
    }
  }
  return { ...shape, colors };
}
