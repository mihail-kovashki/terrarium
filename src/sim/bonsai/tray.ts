import { CELL, roundedFoot, type Vessel } from "../vessel";

const GRID = { columns: 25, rows: 17 };
const HALF = { x: ((GRID.columns - 1) / 2) * CELL, z: ((GRID.rows - 1) / 2) * CELL };
const RADIUS = 0.2;
export const TRAY_WALL = 0.055;
const RIM = 0.345;
/** Soil cannot lie lower than in a jar, so to look shallow the pot has its floor this high. */
const UNDER = 0.14;

/**
 * An open, shallow tray, about 11 by 8 centimetres inside. It is a vessel like
 * any other, only without glass, so moss, stones and soil lie in it as they do in
 * a jar. It is not on the list in `vessels.ts`, so no jar can be started in it yet.
 */
export const TRAY: Vessel = {
  name: "tray",
  label: "Bonsai tray",
  core: { x: HALF.x - RADIUS, z: HALF.z - RADIUS },
  innerRadius: RADIUS,
  half: HALF,
  rim: RIM,
  shoulder: RIM,
  outer: [[0, 0.05], [RADIUS - 0.02, 0.05], [RADIUS + 0.03, 0.08], [RADIUS + TRAY_WALL, RIM]],
  inner: [[0, UNDER], ...roundedFoot(RADIUS, 0.05, UNDER), [RADIUS, RIM]],
  grid: GRID,
  front: 0,
  clay: true,
  stands: 1.5,
  base: 0.02,
  baseReach: RADIUS + TRAY_WALL + 0.13,
  view: { azimuth: 0.25, polar: 1.32, distance: 4.4, at: { x: 0, y: 0.72, z: 0 } },
};
