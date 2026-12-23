import { fromCore, type Vessel } from "./vessel";

/** The way around the glass, from the middle of its front. The shaders that draw on the glass measure it in the same way. */
export const aroundWall = ({ core, innerRadius }: Vessel): number => 4 * (core.x + core.z) + 2 * Math.PI * innerRadius;

/** Where around the glass a place is, from 0 to 1. */
export function alongWall({ core, innerRadius }: Vessel, x: number, z: number): number {
  const quarter = core.x + core.z + (Math.PI / 2) * innerRadius;
  const [ax, az] = [Math.abs(x), Math.abs(z)];
  const way =
    Math.min(ax, core.x) + innerRadius * Math.atan2(Math.max(ax - core.x, 0), Math.max(az - core.z, 1e-6)) + core.z - Math.min(az, core.z);
  const from = x >= 0 ? (z >= 0 ? way : 2 * quarter - way) : z < 0 ? 2 * quarter + way : 4 * quarter - way;
  return (from / (4 * quarter)) % 1;
}

/** The other way round: the place on the inside of the glass. */
export function onWall({ core, innerRadius }: Vessel, along: number): { x: number; z: number } {
  const quarter = core.x + core.z + (Math.PI / 2) * innerRadius;
  const way = (((along % 1) + 1) % 1) * 4 * quarter;
  const part = Math.min(Math.floor(way / quarter), 3);
  const left = part % 2 === 0 ? way - part * quarter : (part + 1) * quarter - way;
  const angle = Math.min(Math.max((left - core.x) / innerRadius, 0), Math.PI / 2);
  const x = Math.min(left, core.x) + innerRadius * Math.sin(angle);
  const z = core.z - Math.max(left - core.x - (Math.PI / 2) * innerRadius, 0) + innerRadius * Math.cos(angle);
  return { x: part < 2 ? x : -x, z: part === 0 || part === 3 ? z : -z };
}

/** How far a place on the glass is from the core, to tell a hit on the wall from one on the rim or the foot. */
export const isWall = (vessel: Vessel, x: number, y: number, z: number): boolean =>
  y > 0.1 && y < vessel.rim && fromCore(vessel, x, z) > vessel.innerRadius * 0.3;
