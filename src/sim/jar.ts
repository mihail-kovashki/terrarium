import { FLOOR, roundedFoot, WALL, type ProfilePoint, type Vessel } from "./vessel";

const BODY_RADIUS = 1.2;
const CORNER = 0.28;
const SHOULDER_START = 1.9;
const SHOULDER_END = 2.4;
const NECK_RADIUS = 0.86;
const RIM_HEIGHT = 2.6;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The silhouette of the jar, or of its hollow when a wall is given. */
function profile(wall: number, bottom: number): ProfilePoint[] {
  const radius = BODY_RADIUS - wall;
  const points: ProfilePoint[] = [[0, bottom], ...roundedFoot(radius, CORNER - wall, bottom)];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    points.push([
      radius + (NECK_RADIUS - BODY_RADIUS) * smooth(t),
      SHOULDER_START + (SHOULDER_END - SHOULDER_START) * t,
    ]);
  }
  points.push([NECK_RADIUS - wall, RIM_HEIGHT]);
  return points;
}

const INSIDE = BODY_RADIUS - WALL;

/** The round glass jar with a neck that every terrarium started in. */
export const JAR: Vessel = {
  name: "jar",
  label: "Jar",
  core: { x: 0, z: 0 },
  innerRadius: INSIDE,
  half: { x: INSIDE, z: INSIDE },
  rim: RIM_HEIGHT,
  shoulder: SHOULDER_START,
  outer: profile(0, 0),
  inner: profile(WALL, FLOOR),
  grid: { columns: 49, rows: 49 },
  front: 0.45,
  glass: "jar",
  view: { azimuth: 0.45, polar: 1.14, distance: 7.6, at: { x: 0, y: 1.15, z: 0 } },
};
