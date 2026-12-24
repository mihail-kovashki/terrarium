import { keep, readKeptJson } from "./kept";

/**
 * Parts of the game that wait behind a menu, and may show themselves once, at
 * the moment they fit: at most one in a visit, and none that the player has
 * already found. Whoever ignores one is not asked again.
 */
export type Door = "shelf" | "picture" | "first day";

const KEY = "terrarium.doors";
/** Whoever loads the page again within this time is still on the same visit. */
const VISIT_MS = 60 * 60_000;

export interface Doors {
  known: readonly string[];
  /** When something last showed itself, in milliseconds. */
  at?: number | undefined;
}

export const mayShow = ({ known, at }: Doors, door: Door, now: number): boolean =>
  !known.includes(door) && !(at !== undefined && now >= at && now - at < VISIT_MS);

function doorsNow(): Doors {
  const kept = readKeptJson(KEY) as Partial<Doors> | undefined;
  return { known: Array.isArray(kept?.known) ? kept.known : [], at: typeof kept?.at === "number" ? kept.at : undefined };
}

/** Whether this one may show itself now. */
export const isWaiting = (door: Door): boolean => mayShow(doorsNow(), door, Date.now());

/** The player has seen it, on their own or because it showed itself. */
export function foundDoor(door: Door): void {
  const doors = doorsNow();
  if (!doors.known.includes(door)) keep(KEY, JSON.stringify({ ...doors, known: [...doors.known, door] }));
}

/** Something has shown itself, so nothing else does on this visit. */
export const tookTurn = (): void => keep(KEY, JSON.stringify({ ...doorsNow(), at: Date.now() }));
