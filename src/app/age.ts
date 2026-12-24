import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";

/**
 * How old a jar is, in words: since its first plant that is still there. One that
 * was planted half grown is no older than the jar.
 */
export function ageOf({ age, items, layers }: Pick<JarState, "age" | "items" | "layers">, planting = false): string {
  if (planting) return "being planted";
  if (items.length === 0) return layers.length > 0 ? "only ground so far" : "still empty";
  const days = Math.floor(Math.min(age, Math.max(0, ...items.map((item) => item.age))) / DAY_MS);
  return days === 0 ? "planted today" : days === 1 ? "one day old" : `${days} days old`;
}
