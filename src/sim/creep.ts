import { elderAt } from "./growth";
import { laid, type Pose, type Thing } from "./ground";
import { ease } from "./math";

/** Old moss at a place in the jar, about to spread. */
export interface Creeper {
  x: number;
  y: number;
  z: number;
  /** How old it is, from 0 when mature to 1 after a year. */
  elder: number;
  scale: number;
}

/** What moss grows onto. Ornaments stay as they were made. */
export const isOvergrown = (kind: string): boolean => kind === "rock" || kind === "wood";

/** How far a mature patch reaches by itself, and how much further it creeps in a year. */
const PATCH = 0.28;
const CREEP = 0.85;
/** Never all over, so that a stone stays a stone. */
const MOST = 0.76;

export const creeperOf = (x: number, y: number, z: number, age: number, scale: number): Creeper => ({ x, y, z, elder: elderAt(age), scale });

/**
 * How mossy each point of a stone or a log has become from the moss beside it,
 * or undefined when none has reached it. It follows from where things are and
 * how old the moss is, so nothing about it is saved, and it goes when they part.
 */
export function creepOver({ item, shape }: Thing, pose: Pose, creepers: readonly Creeper[]): Float32Array | undefined {
  const old = creepers.filter(({ elder }) => elder > 0);
  if (old.length === 0 || !isOvergrown(item.kind)) return undefined;
  const points = laid(shape, item, pose);
  const moss = new Float32Array(points.length / 3);
  let any = false;
  for (const { x, y, z, elder, scale } of old) {
    const from = PATCH * scale;
    const to = from + CREEP * elder;
    for (let i = 0; i < moss.length; i++) {
      // Up is further than along, because it has to climb.
      const away = Math.hypot(points[i * 3]! - x, (points[i * 3 + 1]! - y) * 1.25, points[i * 3 + 2]! - z);
      if (away >= to) continue;
      const amount = MOST * Math.min(elder * 2.5, 1) * (1 - ease(from * 0.6, to, away));
      if (amount > moss[i]!) moss[i] = amount;
      any = true;
    }
  }
  return any ? moss : undefined;
}
