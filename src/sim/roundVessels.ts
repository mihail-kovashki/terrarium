import { JAR } from "./jar";
import { FLOOR, roundedFoot, WALL, type ProfilePoint, type Vessel } from "./vessel";

const BODY_RADIUS = JAR.innerRadius + WALL;
const CORNER = 0.28;

interface Shape {
  name: string;
  label: string;
  /** From above the rounded foot to the rim, on the outside when `wall` is 0 and otherwise that far inside. */
  side(wall: number): ProfilePoint[];
  closed?: boolean;
  base?: number;
  /** How high and from how far away it is first looked at. */
  look: { distance: number; y: number };
}

/** Round vessels stand on the same round ground as the jar. Only the glass above it differs. */
function round({ name, label, side, closed, base, look }: Shape): Vessel {
  const profile = (wall: number, bottom: number): ProfilePoint[] => [
    [0, bottom],
    ...roundedFoot(BODY_RADIUS - wall, CORNER - wall, bottom),
    ...side(wall),
  ];
  const inner = profile(WALL, FLOOR);
  // From the top down to where it is as wide as the ground again.
  let widest = inner.length - 1;
  while (inner[widest]![0] < JAR.innerRadius - 1e-9) widest--;
  return {
    ...JAR,
    name,
    label,
    rim: inner.at(-1)![1],
    shoulder: inner[widest]![1],
    outer: profile(0, 0),
    inner,
    view: { ...JAR.view, distance: look.distance, at: { x: 0, y: look.y, z: 0 } },
    glass: `vessel-${name}`,
    ...(closed && { closed }),
    ...(base && { base }),
  };
}

/** A smooth line through a few points, moved inwards by the wall. */
function through(anchors: readonly ProfilePoint[], wall: number, steps = 7): ProfilePoint[] {
  const points: ProfilePoint[] = [];
  const at = (i: number) => anchors[Math.min(Math.max(i, 0), anchors.length - 1)]!;
  for (let i = 0; i < anchors.length - 1; i++) {
    const [[r0], [r1, y1], [r2, y2], [r3]] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = i === 0 ? 0 : 1; k <= steps; k++) {
      const t = k / steps;
      const r = 2 * r1 + (r2 - r0) * t + (2 * r0 - 5 * r1 + 4 * r2 - r3) * t * t + (3 * r1 - r0 - 3 * r2 + r3) * t ** 3;
      points.push([r / 2 - wall, y1 + (y2 - y1) * t]);
    }
  }
  return points;
}

export const ROUND_VESSELS: readonly Vessel[] = [
  round({
    name: "globe",
    label: "Globe",
    look: { distance: 7.4, y: 1.1 },
    side: (wall) =>
      through([[1.2, 0.5], [1.215, 0.68], [1.32, 0.95], [1.39, 1.25], [1.33, 1.6], [1.13, 1.92], [0.9, 2.16], [0.8, 2.32], [0.83, 2.44]], wall),
  }),
  round({
    name: "tall",
    label: "Tall cylinder",
    look: { distance: 8.6, y: 1.45 },
    side: (wall) => [
      [BODY_RADIUS - wall, 1.5],
      [BODY_RADIUS - wall, 3.15],
    ],
  }),
  round({
    name: "bowl",
    label: "Low bowl",
    look: { distance: 6.8, y: 0.75 },
    side: (wall) => through([[1.2, 0.4], [1.225, 0.7], [1.275, 0.98], [1.34, 1.2]], wall),
  }),
  round({
    name: "bottle",
    label: "Bottle",
    closed: true,
    look: { distance: 8.4, y: 1.4 },
    side: (wall) => through([[1.2, 1.5], [1.17, 1.72], [1.03, 1.98], [0.74, 2.22], [0.47, 2.42], [0.38, 2.62], [0.37, 2.85], [0.38, 3.02]], wall),
  }),
  round({
    name: "bell",
    label: "Bell jar",
    closed: true,
    base: 0.14,
    look: { distance: 8.9, y: 1.18 },
    side: (wall) =>
      Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * (Math.PI / 2);
        return [(BODY_RADIUS - wall) * Math.cos(a), 1.55 + (1.2 - wall) * Math.sin(a)] as const;
      }),
  }),
];
