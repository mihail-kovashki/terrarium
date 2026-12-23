import { JAR } from "./jar";
import { createRandom } from "./random";

/** Soil heights on a square grid laid over the jar, row by row from the back left. */
export type Soil = readonly number[];

export const SOIL = {
  /** Grid points along each side. */
  size: 49,
  lowest: 0.3,
  highest: 1.05,
  start: 0.52,
  /** How far a single pull reaches. */
  reach: 0.62,
} as const;

const HALF = JAR.innerRadius;
const CELL = (2 * HALF) / (SOIL.size - 1);
const STEEPEST = 1.15;
/** The side of a terrace stands up a little steeper. */
export const STEEPEST_CUT = 2.6;

/** Heights are kept to a tenth of a millimetre of a unit, so that saves are short and exact. */
export const SOIL_PRECISION = 1e4;
const round = (height: number) =>
  Math.round(height * SOIL_PRECISION) / SOIL_PRECISION;

const at = (column: number, row: number) => row * SOIL.size + column;
const position = (index: number) => index * CELL - HALF;
const limit = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** A nearly level bed, with a little unevenness so that it looks poured. */
export function createSoil(seed: number): Soil {
  const random = createRandom(seed);
  const waves = Array.from({ length: 5 }, () => {
    const angle = random() * Math.PI * 2;
    const frequency = 1.5 + random() * 3;
    return {
      x: Math.cos(angle) * frequency,
      z: Math.sin(angle) * frequency,
      phase: random() * Math.PI * 2,
      height: 0.02 / frequency,
    };
  });
  return shapeSoil((x, z) =>
    waves.reduce<number>(
      (sum, wave) =>
        sum + wave.height * Math.sin(wave.x * x + wave.z * z + wave.phase),
      SOIL.start,
    ),
  );
}

interface Mound {
  x: number;
  z: number;
  height: number;
  /** How far out it has sunk to about a third of its height. */
  width: number;
}

/** Adds soft mounds to a bed of soil. */
export function heapSoil(soil: Soil, mounds: readonly Mound[]): Soil {
  return shapeSoil((x, z, index) =>
    mounds.reduce(
      (sum, mound) =>
        sum + mound.height * Math.exp(-((x - mound.x) ** 2 + (z - mound.z) ** 2) / mound.width ** 2),
      soil[index]!,
    ),
  );
}

/** Makes soil from a height for each of its grid points. */
export function shapeSoil(height: (x: number, z: number, index: number) => number): number[] {
  const heights: number[] = [];
  for (let row = 0; row < SOIL.size; row++) {
    for (let column = 0; column < SOIL.size; column++) {
      heights.push(
        round(height(position(column), position(row), at(column, row))),
      );
    }
  }
  return heights;
}

/** The height of the soil anywhere in the jar. */
export function soilHeight(soil: Soil, x: number, z: number): number {
  const last = SOIL.size - 1.001;
  const column = limit((x + HALF) / CELL, 0, last);
  const row = limit((z + HALF) / CELL, 0, last);
  const c = Math.floor(column);
  const r = Math.floor(row);
  const u = column - c;
  const v = row - r;
  return (
    (soil[at(c, r)]! * (1 - u) + soil[at(c + 1, r)]! * u) * (1 - v) +
    (soil[at(c, r + 1)]! * (1 - u) + soil[at(c + 1, r + 1)]! * u) * v
  );
}

/**
 * Pulls the soil up, or pushes it down, around a point. The further it is
 * pulled the wider it spreads, which keeps slopes gentle. It always spreads at
 * least as far as `least`.
 */
export function pullSoil(soil: Soil, x: number, z: number, amount: number, least: number = SOIL.reach): Soil {
  const reach = Math.max(least, Math.abs(amount) * 1.5);
  const pulled = shapeSoil((px, pz, index) => {
    const height = soil[index]!;
    const near = 1 - ((px - x) ** 2 + (pz - z) ** 2) / reach ** 2;
    return near <= 0 ? height : easeSoil(height, amount * near * near);
  });
  return settleSoil(pulled, soil);
}

/** Moves a height towards a limit without ever hitting it hard, which would leave a crease. */
export function easeSoil(height: number, change: number): number {
  const room = change > 0 ? SOIL.highest - height : height - SOIL.lowest;
  if (room <= 0) return height;
  return height + Math.sign(change) * room * (1 - Math.exp(-Math.abs(change) / room));
}

/**
 * Lets soil slide from anywhere steeper than soil would stand. Steps that were
 * already cut into it keep their edges.
 */
export function settleSoil(heights: number[], before: Soil, steepest: number = STEEPEST): Soil {
  const most = steepest * CELL;
  const cut = STEEPEST_CUT * CELL;
  const slide = (a: number, b: number) => {
    const difference = heights[a]! - heights[b]!;
    if (Math.abs(difference) <= most) return false;
    const stood = Math.min(Math.abs(before[a]! - before[b]!), cut);
    const excess = Math.abs(difference) - Math.max(most, stood);
    if (excess <= 0) return false;
    const move = Math.sign(difference) * excess * 0.5;
    heights[a]! -= move;
    heights[b]! += move;
    return true;
  };
  for (let pass = 0, moved = true; moved && pass < 60; pass++) {
    moved = false;
    for (let row = 0; row < SOIL.size; row++) {
      for (let column = 0; column < SOIL.size; column++) {
        const here = at(column, row);
        if (column + 1 < SOIL.size && slide(here, at(column + 1, row))) moved = true;
        if (row + 1 < SOIL.size && slide(here, at(column, row + 1))) moved = true;
      }
    }
  }
  return heights.map((height) => round(limit(height, SOIL.lowest, SOIL.highest)));
}
