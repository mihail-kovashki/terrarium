import { CELL, FLOOR, roundedFoot, WALL, type Vessel } from "./vessel";

const GRID = { columns: 75, rows: 35 };
const HALF = { x: ((GRID.columns - 1) / 2) * CELL, z: ((GRID.rows - 1) / 2) * CELL };
const RADIUS = 0.22;
const RIM = 2.1;

/** A low, wide aquarium with softly rounded corners, about 36 by 17 by 21 centimetres. */
export const TANK: Vessel = {
  name: "tank",
  label: "Aquarium",
  core: { x: HALF.x - RADIUS, z: HALF.z - RADIUS },
  innerRadius: RADIUS,
  half: HALF,
  rim: RIM,
  shoulder: RIM,
  outer: [[0, 0], ...roundedFoot(RADIUS + WALL, 0.07, 0), [RADIUS + WALL, RIM]],
  inner: [[0, FLOOR], ...roundedFoot(RADIUS, 0.04, FLOOR), [RADIUS, RIM]],
  grid: GRID,
  front: 0,
  view: { azimuth: 0.3, polar: 1.25, distance: 8.2, at: { x: 0, y: 1, z: 0 } },
  water: 1.78,
};
