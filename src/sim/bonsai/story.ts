import { DAY_MS } from "../growth";
import type { Bonsai } from "./keep";

/** A moment in the life of a tree that is worth a picture. */
export interface Moment {
  /** The tree's age. */
  age: number;
  /** How many of the deeds had been done by then. */
  deeds: number;
}

/**
 * The tree as it came, after each time that the player worked on it, and now. When there are more than fit, only the
 * last of each day counts, and then some are left out evenly.
 */
export function momentsOf({ deeds, since, age }: Pick<Bonsai, "deeds" | "since" | "age">, most: number): Moment[] {
  const given = deeds.filter(({ at }) => at < since).length;
  const all = deeds.flatMap(({ at }, i): Moment[] => (at >= since && deeds[i + 1]?.at !== at ? [{ age: at, deeds: i + 1 }] : []));
  const came: Moment = { age: since, deeds: given };
  const lastDone = all.at(-1)?.age ?? since;
  // Soon after the last cut, now looks just the same.
  const now: Moment[] = age - lastDone < DAY_MS / 2 ? [] : [{ age, deeds: deeds.length }];
  const room = Math.max(most - 1 - now.length, 2);
  let kept = all;
  if (kept.length > room) kept = all.filter((moment, i) => dayOf(all[i + 1]?.age ?? Infinity, since) !== dayOf(moment.age, since));
  if (kept.length > room) kept = Array.from({ length: room }, (_, i) => kept[Math.round((i * (kept.length - 1)) / (room - 1))]!);
  return [came, ...kept, ...now];
}

/** Counted from the day the tree came to the player, which is the first. */
export const dayOf = (age: number, since: number): number => Math.floor((age - since) / DAY_MS) + 1;
