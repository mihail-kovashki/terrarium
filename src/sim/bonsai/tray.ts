import { CELL, roundedFoot, type Vessel } from "../vessel";
import type { PotName } from "./pots";

export const TRAY_WALL = 0.055;
const RIM = 0.345;
/** Soil cannot lie lower than in a jar, so to look shallow a pot has its floor this high. */
const UNDER = 0.14;

/** How large a pot is inside, in cells of the soil's grid, how round its corners are, and how much deeper than the first one. */
interface Size {
  columns: number;
  rows: number;
  radius?: number;
  deep?: number;
}

/**
 * An open, shallow pot. It is a vessel like any other, only without glass, so moss, stones and soil lie in it as they
 * do in a jar. None is on the list in `vessels.ts`, so no jar can be started in one yet. The soil is at the same
 * height in all of them, so a deeper pot stands lower instead, and the tree never moves.
 */
function tray({ columns, rows, radius, deep = 0 }: Size): Vessel {
  const half = { x: (columns / 2) * CELL, z: (rows / 2) * CELL };
  const corner = radius ?? Math.min(half.x, half.z);
  return {
    name: "tray",
    label: "Bonsai tray",
    core: { x: half.x - corner, z: half.z - corner },
    innerRadius: corner,
    half,
    rim: RIM,
    shoulder: RIM,
    outer: [[0, 0.05], [corner - 0.02, 0.05], [corner + 0.03, 0.08], [corner + TRAY_WALL, RIM]],
    inner: [[0, UNDER], ...roundedFoot(corner, 0.05, UNDER), [corner, RIM]],
    grid: { columns: columns + 1, rows: rows + 1 },
    front: 0,
    clay: true,
    stands: 1.5,
    base: 0.02 + deep,
    baseReach: corner + TRAY_WALL + 0.13,
    view: { azimuth: 0.25, polar: 1.32, distance: 4.4, at: { x: 0, y: 0.72, z: 0 } },
  };
}

/** How much deeper the square pot is than the others. */
export const DEEPER = 0.2;
export const TRAYS: Record<PotName, Vessel> = {
  // About 11 by 8 centimetres inside.
  blue: tray({ columns: 24, rows: 16, radius: 0.2 }),
  clay: tray({ columns: 24, rows: 16, radius: 0.07 }),
  oval: tray({ columns: 26, rows: 16 }),
  square: tray({ columns: 18, rows: 18, radius: 0.1, deep: DEEPER }),
  round: tray({ columns: 20, rows: 20 }),
};
/** The one every tree comes in. */
export const TRAY = TRAYS.blue;
