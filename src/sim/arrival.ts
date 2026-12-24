import { opensAt } from "./grown";
import { ageAt, DAY_MS } from "./growth";
import type { ItemKind } from "./items";
import { SPECIES } from "./species";

/** Like a plant from a nursery: anybody can see what it is, and most of its growing is still ahead. */
const LEAVES = 3 * DAY_MS;
/** Flowers come in bud, this long before they open. Younger than that they are hard to tell apart. */
const IN_BUD = 1.4 * DAY_MS;

/** How old a plant is that the player puts in by hand. Stones and wood have no age. */
export function arrivalAge(kind: ItemKind): number {
  if (!SPECIES.has(kind)) return 0;
  const opens = opensAt(kind);
  return opens === undefined ? LEAVES : Math.round(ageAt(opens) - IN_BUD);
}

/** How far a plant that was just put in has settled, from 0 in the hand to 1. Most of it shows in the first moments. */
export const settledAt = (seconds: number): number => 1 - (1 - Math.min(Math.max(seconds / SETTLES_S, 0), 1)) ** 2.5;
export const SETTLES_S = 90;

/** In the hand a plant is still folded, and looks this part of its age. */
export const FOLDED = 0.45;
