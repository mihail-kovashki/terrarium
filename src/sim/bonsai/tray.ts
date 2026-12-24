import { CELL, FLOOR, roundedFoot, type Vessel } from "../vessel";

const GRID = { columns: 37, rows: 25 };
const HALF = { x: ((GRID.columns - 1) / 2) * CELL, z: ((GRID.rows - 1) / 2) * CELL };
const RADIUS = 0.24;
export const TRAY_WALL = 0.07;
const RIM = 0.38;

/**
 * An open, shallow tray, about 17 by 11 centimetres inside. It is a vessel like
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
  inner: [[0, FLOOR], ...roundedFoot(RADIUS, 0.04, FLOOR), [RADIUS, RIM]],
  grid: GRID,
  front: 0,
  clay: true,
  stands: 1.5,
  base: 0.12,
  baseReach: RADIUS + TRAY_WALL + 0.17,
  view: { azimuth: 0.25, polar: 1.32, distance: 4.9, at: { x: 0, y: 0.72, z: 0 } },
};
