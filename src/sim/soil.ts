import { JAR } from "./jar";
import { createRandom } from "./random";
import { CELL, type Vessel } from "./vessel";

/** The soil in a vessel. It never changes; shaping it makes a new one. */
export interface Soil {
  readonly vessel: Vessel;
  /** Heights on the vessel's grid, row by row from the back left. */
  readonly heights: readonly number[];
}

export const SOIL = {
  lowest: 0.3,
  highest: 1.05,
  start: 0.52,
  /** How far a single pull reaches. */
  reach: 0.62,
} as const;

const STEEPEST = 1.15;
/** The side of a terrace stands up a little steeper. */
export const STEEPEST_CUT = 2.6;

/** Heights are kept to a tenth of a millimetre of a unit, so that saves are short and exact. */
export const SOIL_PRECISION = 1e4;
const round = (height: number) =>
  Math.round(height * SOIL_PRECISION) / SOIL_PRECISION;

const limit = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** Where one of the grid's points is in its vessel. */
export const soilPoint = ({ grid, half }: Vessel, index: number) => ({
  x: (index % grid.columns) * CELL - half.x,
  z: Math.floor(index / grid.columns) * CELL - half.z,
});

/** A nearly level bed, with a little unevenness so that it looks poured. */
export function createSoil(seed: number, vessel: Vessel = JAR): Soil {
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
  return grid(vessel, (x, z) =>
    waves.reduce<number>(
      (sum, wave) =>
        sum + wave.height * Math.sin(wave.x * x + wave.z * z + wave.phase),
      SOIL.start,
    ),
  );
}

/** Gives every point a new height worked out from its place and its height, and lets anything too steep slide. */
export function shapeSoil(
  soil: Soil,
  height: (x: number, z: number, height: number) => number,
  steepest: number = STEEPEST,
): Soil {
  const shaped = grid(soil.vessel, (x, z, index) => limit(height(x, z, soil.heights[index]!), SOIL.lowest, SOIL.highest));
  return settle(shaped.heights, soil, steepest);
}

function grid(vessel: Vessel, height: (x: number, z: number, index: number) => number): { vessel: Vessel; heights: number[] } {
  const { grid, half } = vessel;
  const heights: number[] = [];
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      heights.push(round(height(column * CELL - half.x, row * CELL - half.z, heights.length)));
    }
  }
  return { vessel, heights };
}

/** The height of the soil anywhere in its vessel. */
export function soilHeight({ vessel: { grid, half }, heights }: Soil, x: number, z: number): number {
  const column = limit((x + half.x) / CELL, 0, grid.columns - 1.001);
  const row = limit((z + half.z) / CELL, 0, grid.rows - 1.001);
  const c = Math.floor(column);
  const r = Math.floor(row);
  const u = column - c;
  const v = row - r;
  const at = r * grid.columns + c;
  const next = at + grid.columns;
  return (
    (heights[at]! * (1 - u) + heights[at + 1]! * u) * (1 - v) +
    (heights[next]! * (1 - u) + heights[next + 1]! * u) * v
  );
}

/** For asking about the height of the soil again and again at the same places, which only have to be found on the grid once. */
export function soilSampler({ grid, half }: Vessel, places: readonly (readonly [x: number, z: number])[]) {
  const at = new Uint32Array(places.length);
  const across = new Float64Array(places.length);
  const deep = new Float64Array(places.length);
  places.forEach(([x, z], i) => {
    const column = limit((x + half.x) / CELL, 0, grid.columns - 1.001);
    const row = limit((z + half.z) / CELL, 0, grid.rows - 1.001);
    at[i] = Math.floor(row) * grid.columns + Math.floor(column);
    across[i] = column - Math.floor(column);
    deep[i] = row - Math.floor(row);
  });
  /** The same as `soilHeight` at one of the places. */
  return ({ heights }: Soil, i: number): number => {
    const here = at[i]!;
    const next = here + grid.columns;
    const u = across[i]!;
    const v = deep[i]!;
    return (
      (heights[here]! * (1 - u) + heights[here + 1]! * u) * (1 - v) +
      (heights[next]! * (1 - u) + heights[next + 1]! * u) * v
    );
  };
}

/**
 * Pulls the soil up, or pushes it down, around a point. The further it is
 * pulled the wider it spreads, which keeps slopes gentle. It always spreads at
 * least as far as `least`.
 */
export function pullSoil(soil: Soil, x: number, z: number, amount: number, least: number = SOIL.reach): Soil {
  const reach = Math.max(least, Math.abs(amount) * 1.5);
  return shapeSoil(soil, (px, pz, height) => {
    const near = 1 - ((px - x) ** 2 + (pz - z) ** 2) / reach ** 2;
    return near <= 0 ? height : easeSoil(height, amount * near * near);
  });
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
function settle(heights: number[], { vessel, heights: before }: Soil, steepest: number): Soil {
  const { columns, rows } = vessel.grid;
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
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const here = row * columns + column;
        if (column + 1 < columns && slide(here, here + 1)) moved = true;
        if (row + 1 < rows && slide(here, here + columns)) moved = true;
      }
    }
  }
  return { vessel, heights: heights.map((height) => round(limit(height, SOIL.lowest, SOIL.highest))) };
}
