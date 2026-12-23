import type { Shape } from "./shapes/shape";
import type { Soil } from "./soil";
import { CELL, FLOOR, fromCore } from "./vessel";

/**
 * How high still water stands in a jar, in jar units like the height of the
 * soil. Null leaves it to the vessel and the landscape, and `DRY` is a jar the player keeps
 * without water wherever it is.
 */
export type WaterLevel = number | null;

export const DRY = 0;

/** The highest ground stays at least this far out of the water. */
const SHOWS = 0.02;
/** A level bed still takes this much water. */
const LEAST_DEPTH = 0.15;

/** Where water really stands, or undefined when the jar is dry. */
export function standingWater({ vessel }: Soil, chosen: WaterLevel, landscape: number | undefined): number | undefined {
  const level = chosen ?? vessel.water ?? landscape ?? DRY;
  return level > FLOOR ? level : undefined;
}

/** The lowest and highest level worth offering: from the deepest hollow to just under the highest ground. */
export function waterRange(soil: Soil): { low: number; high: number } {
  let low = Infinity;
  let high = -Infinity;
  const { vessel, heights } = soil;
  const { grid, half } = vessel;
  heights.forEach((height, i) => {
    // The corners of the grid are outside the glass.
    if (fromCore(vessel, (i % grid.columns) * CELL - half.x, Math.floor(i / grid.columns) * CELL - half.z) > vessel.innerRadius) return;
    low = Math.min(low, height);
    high = Math.max(high, height);
  });
  // What is made to hold water can be filled almost to the rim.
  if (vessel.water !== undefined) return { low, high: vessel.rim - 0.15 };
  return { low, high: Math.max(high - SHOWS, low + LEAST_DEPTH) };
}

/** The level for a slider from 0, which is dry, to 1. */
export function levelAt(soil: Soil, part: number): number {
  if (part <= 0) return DRY;
  const { low, high } = waterRange(soil);
  return Math.round((low + (high - low) * Math.min(part, 1)) * 1e4) / 1e4;
}

/** Where the slider stands for a level. Shaping the soil moves it, because the level itself stays. */
export function partOf(soil: Soil, level: number | undefined): number {
  if (level === undefined) return 0;
  const { low, high } = waterRange(soil);
  return Math.min(Math.max((level - low) / (high - low), 0), 1);
}

/** On land, floating leaves lie this close to the ground. */
const LYING = 0.012;

/**
 * Stretches a plant's stalks so that leaves drawn for water of one depth lie on
 * water of another. Everything above the water, such as a flower, keeps its shape.
 */
export function reachWater<S extends Pick<Shape, "positions">>(shape: S, drawnFor: number, depth: number): S {
  const real = Math.max(depth, LYING);
  const positions = shape.positions.slice();
  for (let i = 1; i < positions.length; i += 3) {
    const y = positions[i]!;
    // What is below the ground stays there.
    if (y > 0) positions[i] = y < drawnFor ? (y * real) / drawnFor : y + real - drawnFor;
  }
  return { ...shape, positions };
}
