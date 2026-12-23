import type { Shape } from "./shapes/shape";
import { soilPoint, type Soil } from "./soil";
import { FLOOR, fromCore } from "./vessel";

/**
 * How high still water stands in a jar, in jar units like the height of the
 * soil. Null leaves it to the landscape and the vessel, and `DRY` is a jar the player keeps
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
  const level = chosen ?? landscape ?? vessel.water ?? DRY;
  return level > FLOOR ? level : undefined;
}

/** On the slider, this much is for pools with land around them. The rest covers the land, up to a full vessel. */
const POOLS = 0.65;

/** The levels worth offering: from the deepest hollow to just under the highest ground, and to a full vessel. */
export function waterRange(soil: Soil): { low: number; high: number; full: number } {
  let low = Infinity;
  let high = -Infinity;
  const { vessel, heights } = soil;
  heights.forEach((height, i) => {
    // The corners of the grid are outside the glass.
    const { x, z } = soilPoint(vessel, i);
    if (fromCore(vessel, x, z) > vessel.innerRadius) return;
    low = Math.min(low, height);
    high = Math.max(high, height);
  });
  high = Math.max(high - SHOWS, low + LEAST_DEPTH);
  // What is made to hold water can be filled almost to the rim, and anything else as far as its walls are straight.
  return { low, high, full: Math.max(vessel.water === undefined ? vessel.shoulder - SHOWS : vessel.rim - 0.15, high + SHOWS) };
}

/** The level for a slider from 0, which is dry, to 1. */
export function levelAt(soil: Soil, part: number): number {
  if (part <= 0) return DRY;
  const { low, high, full } = waterRange(soil);
  const level = part <= POOLS ? low + ((high - low) * part) / POOLS : high + ((full - high) * (Math.min(part, 1) - POOLS)) / (1 - POOLS);
  return Math.round(level * 1e4) / 1e4;
}

/** Where the slider stands for a level. Shaping the soil moves it, because the level itself stays. */
export function partOf(soil: Soil, level: number | undefined): number {
  if (level === undefined) return 0;
  const { low, high, full } = waterRange(soil);
  if (level <= high) return Math.max(((level - low) / (high - low)) * POOLS, 0);
  return Math.min(POOLS + ((level - high) / (full - high)) * (1 - POOLS), 1);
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
