import { isPlant } from "./items";
import type { JarState } from "./state";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MATURE_MS = 14 * DAY_MS;

/**
 * How grown a plant is, from 0 when planted to 1 when mature. Growth is
 * quickest at the start, so that the first day away already shows.
 */
export function growthAt(ageMs: number): number {
  const t = Math.min(Math.max(ageMs / MATURE_MS, 0), 1);
  return 1 - (1 - t) ** 2.5;
}

/** Lets every plant grow. Its age is all that changes. */
export function grow(state: JarState, ms: number): void {
  for (const item of state.items) if (isPlant(item.kind)) item.age += ms;
}

/**
 * Brings the jar up to the present, however long it has been. A clock that has
 * moved backwards adds nothing, and growth carries on from the new time.
 */
export function catchUp(state: JarState, now: number): void {
  grow(state, Math.max(now - state.lastSeen, 0));
  state.lastSeen = now;
}
