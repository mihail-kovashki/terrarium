import { aroundWall, onWall } from "./wall";
import { LINE_STEP, withPoint, type Line } from "./lines";
import { soilHeight, type Soil } from "./soil";

export type PatternName = "peaks" | "flames" | "petals";

export interface Pattern {
  name: PatternName;
  /** How often it repeats around the glass. */
  count: number;
  /** How deep it reaches below the top of the ground. */
  depth: number;
  /** Where around the glass it has its middle. */
  along?: number;
}

export const REPEATS = { fewest: 6, most: 40 } as const;

/** One stroke of a pattern: how far to the side, in repeats, and how deep, from 0 to 1, as it goes on from 0 to 1. */
type Stroke = (part: number) => readonly [aside: number, deep: number];

const STROKES: Record<PatternName, readonly Stroke[]> = {
  peaks: [(t) => [0, t]],
  // Down and up in turns.
  flames: [(t) => [0, t], (t) => [0.5, 1 - 0.85 * t]],
  // Two sides that swing out and meet, and the rib between them.
  petals: [(t) => [-0.36 * Math.sin(Math.PI * t), t], (t) => [0.36 * Math.sin(Math.PI * t), t], (t) => [0, 0.75 * t]],
};

/** The lines that draw a pattern evenly all around the glass, from the top of the ground down. */
export function patternLines(soil: Soil, { name, count, depth, along = 0 }: Pattern): Line[] {
  const { vessel } = soil;
  const way = aroundWall(vessel);
  const topAt = (at: number) => {
    const { x, z } = onWall(vessel, at);
    return soilHeight(soil, x, z);
  };
  const lines: Line[] = [];
  for (let i = 0; i < count; i++) {
    for (const stroke of STROKES[name]) {
      const place = (part: number) => {
        const [aside, deep] = stroke(part);
        const at = (((along + (i + aside) / count) % 1) + 1) % 1;
        const top = topAt(at);
        return { along: at, y: top - deep * depth, top };
      };
      let line: Line = [];
      const steps = Math.max(Math.ceil((depth + way / count / 2) / (LINE_STEP * 1.5)), 2);
      for (let k = 0; k <= steps; k++) line = withPoint(line, place(k / steps));
      lines.push(line);
    }
  }
  return lines;
}
