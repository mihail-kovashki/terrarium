import { STARTS_AT, type Cut, type Deed } from "./tree";

/** Everything about a bonsai that is worth keeping. As with a jar's plants, its shape is never saved. */
export interface Bonsai {
  seed: number;
  /** In milliseconds. */
  age: number;
  /** What the player did to it, oldest first. */
  deeds: readonly Deed[];
  /** The time up to which it has grown, in milliseconds since 1970. */
  lastSeen: number;
}

/** A format of its own while this is being tried, so that no jar is touched by it. */
const VERSION = 1;
/** Places on a limb and angles are kept this exactly. */
const PRECISION = 1e4;
export const rounded = (value: number): number => Math.round(value * PRECISION) / PRECISION;

export const newBonsai = (seed: number, now: number): Bonsai => ({ seed: seed >>> 0, age: STARTS_AT, deeds: [], lastSeen: now });

export const writeBonsai = (bonsai: Bonsai): string => JSON.stringify({ version: VERSION, ...bonsai });

/** Undefined when it is not a bonsai that this version can read. */
export function readBonsai(text: string): Bonsai | undefined {
  try {
    const { version, seed, age, deeds, lastSeen } = JSON.parse(text) as Record<string, unknown>;
    if (version !== VERSION || !Array.isArray(deeds)) return undefined;
    if (![seed, age, lastSeen].every(Number.isFinite) || !deeds.every(isDeed)) return undefined;
    return { seed: seed as number, age: age as number, deeds, lastSeen: lastSeen as number };
  } catch {
    return undefined;
  }
}

function isDeed(value: unknown): value is Deed {
  if (typeof value !== "object" || value === null) return false;
  const deed = value as Record<string, unknown>;
  if (!Number.isFinite(deed.at) || typeof deed.limb !== "string") return false;
  return deed.do === "cut" ? Number.isFinite(deed.from) : deed.do === "wire" && Number.isFinite(deed.turn) && Number.isFinite(deed.rise);
}

/**
 * Adds a cut. On fine wood that `regrows`, only the last cut counts for how it looks now, so an older one is
 * forgotten. Otherwise a tree that is clipped every week would need more room each time.
 */
export const addCut = (deeds: readonly Deed[], cut: Cut, regrows: boolean): Deed[] => [
  ...(regrows ? deeds.filter((deed) => deed.do !== "cut" || deed.limb !== cut.limb) : deeds),
  cut,
];

/** Takes back the last thing done. All the snips of one stroke were made at the same moment, and go together. */
export function takeBack(deeds: readonly Deed[]): { left: Deed[]; taken: Deed[] } {
  const last = deeds.at(-1)?.at;
  let from = deeds.length;
  while (from > 0 && deeds[from - 1]!.at === last) from--;
  return { left: deeds.slice(0, from), taken: deeds.slice(from) };
}
