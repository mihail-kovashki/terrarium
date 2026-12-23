/**
 * The jar's shape. One unit is about ten centimetres and y = 0 is the table.
 * Both the simulation (what fits inside) and the renderer (the glass) read it
 * from here, so they can never disagree about where the glass is.
 */

/** A point on the jar's silhouette: distance from the axis, and height. */
export type ProfilePoint = readonly [radius: number, height: number];

const WALL = 0.055;
const BASE = 0.1;
const BODY_RADIUS = 1.2;
const CORNER = 0.28;
const SHOULDER_START = 1.9;
const SHOULDER_END = 2.4;
const NECK_RADIUS = 0.86;
const RIM_HEIGHT = 2.6;

const smooth = (t: number) => t * t * (3 - 2 * t);

function outerProfile(): ProfilePoint[] {
  const points: ProfilePoint[] = [[0, 0]];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    points.push([
      BODY_RADIUS - CORNER + Math.sin(a) * CORNER,
      CORNER - Math.cos(a) * CORNER,
    ]);
  }
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    points.push([
      BODY_RADIUS + (NECK_RADIUS - BODY_RADIUS) * smooth(t),
      SHOULDER_START + (SHOULDER_END - SHOULDER_START) * t,
    ]);
  }
  points.push([NECK_RADIUS, RIM_HEIGHT]);
  return points;
}

function innerProfile(): ProfilePoint[] {
  const points: ProfilePoint[] = [[0, BASE]];
  const corner = CORNER - WALL;
  const radius = BODY_RADIUS - WALL;
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    points.push([
      radius - corner + Math.sin(a) * corner,
      BASE + corner - Math.cos(a) * corner,
    ]);
  }
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    points.push([
      radius + (NECK_RADIUS - BODY_RADIUS) * smooth(t),
      SHOULDER_START + (SHOULDER_END - SHOULDER_START) * t,
    ]);
  }
  points.push([NECK_RADIUS - WALL, RIM_HEIGHT]);
  return points;
}

export const JAR = {
  /** Height of the inside floor. */
  floor: BASE,
  /** Height of the open rim. */
  rim: RIM_HEIGHT,
  /** Up to this height the inside is at its widest. Above it, it narrows towards the neck. */
  shoulder: SHOULDER_START,
  /** Widest inside radius. */
  innerRadius: BODY_RADIUS - WALL,
  outer: outerProfile() as readonly ProfilePoint[],
  inner: innerProfile() as readonly ProfilePoint[],
} as const;

/** Inside radius of the glass at a height, or 0 outside the jar's hollow. */
export function innerRadiusAt(height: number): number {
  const points = JAR.inner;
  if (height < JAR.floor || height > JAR.rim) return 0;
  for (let i = 1; i < points.length; i++) {
    const [r0, y0] = points[i - 1]!;
    const [r1, y1] = points[i]!;
    if (height <= y1) {
      return y1 === y0 ? r1 : r0 + ((r1 - r0) * (height - y0)) / (y1 - y0);
    }
  }
  return 0;
}
