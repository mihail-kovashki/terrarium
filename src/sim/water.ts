import { LIFT_SIZE, type Ground } from "./ground";
import { JAR } from "./jar";
import { SOIL, soilHeight, type Soil } from "./soil";

/**
 * How high still water stands in a jar, in jar units like the height of the
 * soil. Null leaves it to the landscape, and `DRY` is a jar the player keeps
 * without water wherever it is.
 */
export type WaterLevel = number | null;

export const DRY = 0;

/** The highest ground stays at least this far out of the water. */
const SHOWS = 0.02;
/** A level bed still takes this much water. */
const LEAST_DEPTH = 0.15;

/** Where water really stands, or undefined when the jar is dry. */
export function standingWater(chosen: WaterLevel, landscape: number | undefined): number | undefined {
  const level = chosen ?? landscape ?? DRY;
  return level > JAR.floor ? level : undefined;
}

const HALF = JAR.innerRadius;
const CELL = (2 * HALF) / (SOIL.size - 1);

/** The lowest and highest level worth offering: from the deepest hollow to just under the highest ground. */
export function waterRange(soil: Soil): { low: number; high: number } {
  let low = Infinity;
  let high = -Infinity;
  soil.forEach((height, i) => {
    // The corners of the grid are outside the jar.
    if (Math.hypot((i % SOIL.size) * CELL - HALF, Math.floor(i / SOIL.size) * CELL - HALF) > HALF) return;
    low = Math.min(low, height);
    high = Math.max(high, height);
  });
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

/**
 * What a floating plant lies on. In the water it lies level and passes over
 * whatever is below, and a rock beside it does not lift its leaves. On a bank or
 * on something that stands out of the water, it lies there and hangs over it.
 */
export interface Floating {
  afloat: Ground;
  ashore: Ground;
}

export function floatingGround(ground: Ground, level: number): Floating {
  const soil = ground.soil.map((height) => Math.max(height, level));
  const afloat: Ground = { soil };
  if (!ground.lift) return { afloat, ashore: afloat };
  const cell = (2 * HALF) / (LIFT_SIZE - 1);
  const lift = ground.lift.map((rise, i) => {
    if (rise === 0) return 0;
    const [x, z] = [(i % LIFT_SIZE) * cell - HALF, Math.floor(i / LIFT_SIZE) * cell - HALF];
    return Math.max(soilHeight(ground.soil, x, z) + rise - soilHeight(soil, x, z), 0);
  });
  return { afloat, ashore: { soil, lift } };
}
