import { innerRadiusAt, type Vessel } from "../sim/vessel";

/** One of many steps around a vessel, from the middle of its front and back to there. */
export interface Step {
  /** The middle of the round corner it belongs to. */
  cx: number;
  cz: number;
  /** Straight out through the glass. */
  nx: number;
  nz: number;
  /** From 0 to a full turn, growing evenly with the way around. */
  turn: number;
}

/** The way around at a radius of 1 more than the core, for something drawn just inside the glass. */
export const wayAround = ({ core, innerRadius }: Vessel): number =>
  4 * (core.x + core.z) + Math.PI * 2 * (innerRadius + 0.035);

/** Steps around the glass. `detail` is how many a round jar gets, and a longer way gets more. */
export function goAround(vessel: Vessel, detail: number): Step[] {
  const { core } = vessel;
  const full = Math.PI * 2;
  if (core.x === 0 && core.z === 0) {
    return Array.from({ length: detail + 1 }, (_, i) => {
      const turn = (i / detail) * full;
      return { cx: 0, cz: 0, nx: Math.sin(turn), nz: Math.cos(turn), turn };
    });
  }
  const way = wayAround(vessel);
  const along = (length: number) => Math.max(Math.ceil((length / way) * detail * 1.4), 1);
  const steps: Step[] = [];
  const corner = Math.PI / 2;
  const arc = Math.max(Math.round(detail / 14), 4);
  const put = (cx: number, cz: number, angle: number, gone: number) =>
    steps.push({ cx, cz, nx: Math.sin(angle), nz: Math.cos(angle), turn: (gone / way) * full });
  const radius = vessel.innerRadius + 0.035;
  let gone = 0;
  const straight = (from: readonly [number, number], to: readonly [number, number], angle: number) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const parts = along(length);
    for (let i = 0; i < parts; i++) {
      const t = i / parts;
      put(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, angle, gone + length * t);
    }
    gone += length;
  };
  const corners = [[core.x, core.z], [core.x, -core.z], [-core.x, -core.z], [-core.x, core.z]] as const;
  let from: readonly [number, number] = [0, core.z];
  corners.forEach((to, i) => {
    straight(from, to, i * corner);
    for (let k = 0; k < arc; k++) put(...to, (i + k / arc) * corner, gone + (radius * corner * k) / arc);
    gone += radius * corner;
    from = to;
  });
  straight(from, [0, core.z], 0);
  put(0, core.z, 0, gone);
  return steps;
}

/**
 * Real glass bends what is inside outwards until it seems to touch the outside.
 * The glass here bends nothing, so soil and water are drawn a little wider, by
 * this many times in each direction.
 */
export function spread({ innerRadius, half }: Vessel, amount: number): { x: number; z: number } {
  const wider = (amount - 1) * Math.max(innerRadius, 1.145);
  return { x: 1 + wider / half.x, z: 1 + wider / half.z };
}

/** A spot at a height, scattered evenly by two numbers from 0 to 1. */
export function scatterIn(vessel: Vessel, a: number, b: number, height: number, margin: number): [x: number, z: number] {
  const { core } = vessel;
  const radius = innerRadiusAt(vessel, height) - margin;
  if (core.x === 0 && core.z === 0) {
    return [Math.cos(b * Math.PI * 2) * Math.sqrt(a) * radius, Math.sin(b * Math.PI * 2) * Math.sqrt(a) * radius];
  }
  return [(2 * b - 1) * (core.x + radius), (2 * a - 1) * (core.z + radius)];
}
