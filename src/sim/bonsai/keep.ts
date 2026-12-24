import { SEASONS } from "../season";
import { HABITS, TREE_KINDS, type TreeKind } from "./kinds";
import { POT_NAMES, type PotName } from "./pots";
import { onLimb, STARTS_AT, type Cut, type Deed } from "./tree";

/** Everything about a bonsai that is worth keeping. As with a jar's plants, its shape is never saved. */
export interface Bonsai {
  kind: TreeKind;
  /** Its shape. The first tree has the same one for everybody. */
  seed: number;
  /** Which of the player's trees it is. What is kept beside it, such as its name, goes by this. */
  id: number;
  /** In milliseconds. */
  age: number;
  /** What the player did to it, oldest first. */
  deeds: readonly Deed[];
  /** The time up to which it has grown, in milliseconds since 1970. */
  lastSeen: number;
  /** The tree's age when it came to the player. What was done to it before is part of the tree, and is never taken back. */
  since: number;
}

/** A format of its own while this is being tried, so that no jar is touched by it. The first one wrote every deed in full, until the third there was one kind of tree, until the fourth bare wood never woke, until the fifth nothing was stripped, and until the sixth there was one pot. */
const VERSION = 6;
/** Places on a limb and angles are kept this exactly. */
const PRECISION = 1e4;
export const rounded = (value: number): number => Math.round(value * PRECISION) / PRECISION;

export const newBonsai = (seed: number, now: number, kind: TreeKind = "elm"): Bonsai => {
  const age = STARTS_AT * HABITS[kind].older;
  return { kind, seed: seed >>> 0, id: seed >>> 0, age, deeds: [], lastSeen: now, since: age };
};

/**
 * A tree that is clipped for years has thousands of snips, so they are packed. The names of the limbs stand once,
 * sorted, and each begins with how much of the one before it stays, as a digit in base 36. The snips of one stroke
 * follow each other as pairs: which limb, and where on it. After them comes the season, on a tree that has seasons.
 * What woke in bare wood and what was stripped are kept in the same way, behind a word that says so. A pot has its name
 * there.
 */
type Packed = readonly [at: number, cuts: readonly number[], season?: number] | readonly [at: number, limb: number, turn: number, rise: number] | readonly [at: number, what: typeof WOKE | typeof BARED, places: readonly number[], season?: number] | readonly [at: number, what: typeof POTTED, pot: PotName];
const WOKE = "woke";
const BARED = "bared";
const POTTED = "pot";

export function writeBonsai({ kind, seed, id, age, deeds, lastSeen, since }: Bonsai): string {
  const names = [...new Set(deeds.filter(onLimb).map(({ limb }) => limb))].sort();
  const place = new Map(names.map((name, i) => [name, i]));
  const limbs = names.map((name, i) => {
    const before = names[i - 1] ?? "";
    let same = 0;
    while (same < Math.min(35, name.length) && name[same] === before[same]) same++;
    return same.toString(36) + name.slice(same);
  });
  const packed: Packed[] = [];
  let stroke: { do: "cut" | "sprout" | "strip"; at: number; in: Cut["in"]; places: number[] } | undefined;
  for (const deed of deeds) {
    if (deed.do === "pot") {
      stroke = undefined;
      packed.push([deed.at, POTTED, deed.pot]);
      continue;
    }
    const limb = place.get(deed.limb)!;
    if (deed.do === "wire") {
      stroke = undefined;
      packed.push([deed.at, limb, whole(deed.turn), whole(deed.rise)]);
      continue;
    }
    const made = deed.do === "strip" ? undefined : deed.in;
    if (stroke?.at !== deed.at || stroke.in !== made || stroke.do !== deed.do) {
      stroke = { do: deed.do, at: deed.at, in: made, places: [] };
      const { at, places } = stroke;
      const season = made ? ([SEASONS.indexOf(made)] as const) : ([] as const);
      packed.push(deed.do === "cut" ? [at, places, ...season] : [at, deed.do === "sprout" ? WOKE : BARED, places, ...season]);
    }
    stroke.places.push(limb, whole(deed.from));
  }
  return JSON.stringify({ version: VERSION, kind, seed, id, age, lastSeen, since, limbs, deeds: packed });
}

const whole = (value: number) => Math.round(value * PRECISION);

function unpack(limbs: readonly string[], packed: readonly Packed[]): unknown[] {
  let before = "";
  const names = limbs.map((text) => (before = before.slice(0, parseInt(text[0]!, 36)) + text.slice(1)));
  return packed.flatMap((entry): unknown[] => {
    const [at, what] = entry;
    if (what === POTTED) return [{ do: "pot", at, pot: entry[2] }];
    if (typeof what === "number") return [{ do: "wire", at, limb: names[what], turn: entry[2]! / PRECISION, rise: entry[3]! / PRECISION }];
    const [kind, places, season] = entry[1] === WOKE || entry[1] === BARED ? ([entry[1] === WOKE ? "sprout" : "strip", entry[2], entry[3]] as const) : (["cut", entry[1] as readonly number[], entry[2] as number | undefined] as const);
    return Array.from({ length: places.length / 2 }, (_, i) => ({ do: kind, at, limb: names[places[i * 2]!], from: places[i * 2 + 1]! / PRECISION, ...(season !== undefined && { in: SEASONS[season] ?? "?" }) }));
  });
}

/** Undefined when it is not a bonsai that this version can read. */
export function readBonsai(text: string): Bonsai | undefined {
  try {
    const { version, kind = "elm", seed, id = seed, age, deeds: kept, limbs, lastSeen, since = STARTS_AT } = JSON.parse(text) as Record<string, unknown>;
    if (![1, 2, 3, 4, 5, VERSION].includes(version as number) || !TREE_KINDS.includes(kind as TreeKind)) return undefined;
    const deeds = version === 1 ? kept : unpack(limbs as string[], kept as Packed[]);
    if (!Array.isArray(deeds) || ![seed, id, age, lastSeen, since].every(Number.isFinite) || !deeds.every(isDeed)) return undefined;
    return { kind: kind as TreeKind, seed: seed as number, id: id as number, age: age as number, deeds, lastSeen: lastSeen as number, since: since as number };
  } catch {
    return undefined;
  }
}

function isDeed(value: unknown): value is Deed {
  if (typeof value !== "object" || value === null) return false;
  const deed = value as Record<string, unknown>;
  if (!Number.isFinite(deed.at)) return false;
  if (deed.do === "pot") return (POT_NAMES as readonly unknown[]).includes(deed.pot);
  if (typeof deed.limb !== "string") return false;
  if (deed.do === "strip") return Number.isFinite(deed.from);
  return deed.do === "cut" || deed.do === "sprout" ? Number.isFinite(deed.from) && (deed.in === undefined || (SEASONS as readonly unknown[]).includes(deed.in)) : deed.do === "wire" && Number.isFinite(deed.turn) && Number.isFinite(deed.rise);
}

/**
 * Adds a cut. On fine wood that `regrows`, only the last cut counts for how it looks now, so an older one is
 * forgotten. Otherwise a tree that is clipped every week would need more room each time.
 */
export const addCut = (deeds: readonly Deed[], cut: Cut, regrows: boolean): Deed[] => [
  ...(regrows ? deeds.filter((deed) => deed.do !== "cut" || deed.limb !== cut.limb) : deeds),
  cut,
];

/** Whether anything here was done by the player. */
export const hasOwn = ({ deeds, since }: Pick<Bonsai, "deeds" | "since">): boolean => (deeds.at(-1)?.at ?? -1) >= since;

/** Takes back the last thing done. All the snips of one stroke were made at the same moment, and go together. */
export function takeBack(deeds: readonly Deed[], since = 0): { left: Deed[]; taken: Deed[] } {
  const last = deeds.at(-1)?.at;
  if (last === undefined || last < since) return { left: [...deeds], taken: [] };
  let from = deeds.length;
  while (from > 0 && deeds[from - 1]!.at === last) from--;
  return { left: deeds.slice(0, from), taken: deeds.slice(from) };
}
