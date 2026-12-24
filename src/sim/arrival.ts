import { opensAt } from "./grown";
import { ageAt, DAY_MS } from "./growth";
import { reachOf, type Item, type ItemKind } from "./items";
import { clamp } from "./math";
import { SPECIES } from "./species";

/** Like a plant from a nursery: anybody can see what it is, and most of its growing is still ahead. */
const LEAVES = 3 * DAY_MS;
/** Whoever buys a tree gets one with a trunk. Often the whole jar is built around it. */
const WITH_A_TRUNK = 6 * DAY_MS;
/** Flowers come in bud, this long before they open. Younger than that they are hard to tell apart. */
const IN_BUD = 1.4 * DAY_MS;

/** How old a plant is that the player puts in by hand. Stones and wood have no age. */
export function arrivalAge(kind: ItemKind): number {
  if (!SPECIES.has(kind)) return 0;
  if (hasTrunk(kind)) return WITH_A_TRUNK;
  const opens = opensAt(kind);
  return opens === undefined ? LEAVES : Math.round(ageAt(opens) - IN_BUD);
}

const hasTrunk = (kind: ItemKind): boolean => kind === "tree-fern" || SPECIES.get(kind)?.group === "trees";

/** How far a plant that was just put in has settled, from 0 in the hand to 1. Most of it shows in the first moments. */
export const settledAt = (seconds: number): number => 1 - (1 - Math.min(Math.max(seconds / SETTLES_S, 0), 1)) ** 2.5;
export const SETTLES_S = 90;

/** In the hand a plant is still folded, and looks this part of its age. */
export const FOLDED = 0.45;

type Put = Pick<Item, "kind" | "age" | "put">;

/** How many days it takes until the leaves of a new plant are as dark as those of others. Moss needs longest, because it is as green as the ground and stays low. */
const DARKENS = { leaves: 2, moss: 6 };
/** Moss is all green, so it takes less to stand out by day. */
const MOSS_LIGHT = 0.65;

/** How light the leaves of a plant still are, from 0 to 1. Only what was put in by hand looks new. */
export function freshAt({ kind, age, put }: Put): number {
  if (put === null) return 0;
  const days = (age - put) / DAY_MS;
  return kind === "moss" ? MOSS_LIGHT * clamp(1 - days / DARKENS.moss) : clamp(1 - days / DARKENS.leaves);
}

/** How freshly the soil around a plant was turned, from 1 to 0. It closes again within a day. */
export function turnedAt({ kind, age, put, lift }: Put & Pick<Item, "lift">): number {
  const species = SPECIES.get(kind);
  if (put === null || !species || species.floats !== undefined || Math.abs(lift) > 0.03) return 0;
  return clamp(1 - (age - put) / DAY_MS);
}

/** Where the soil was turned, around each plant that was put in a short while ago. */
export const turnedIn = (items: readonly Item[]): { x: number; z: number; radius: number; amount: number }[] =>
  items.flatMap((item) => {
    const amount = turnedAt(item);
    return amount > 0 ? [{ x: item.x, z: item.z, radius: reachOf(item) * 0.8 + 0.09, amount }] : [];
  });
