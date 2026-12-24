import { SAVE_VERSION } from "../sim/save";

/** Jars as they were before the game first wrote them in a newer format, oldest copy first. */
export const OLDER_KEY = "terrarium.older";

/** One jar, exactly as an earlier version of the game wrote it. */
export interface OlderCopy {
  /** The jar it is a copy of. */
  seed: number;
  /** The save format it is written in. */
  version: number;
  /** When it was put aside. */
  at: number;
  text: string;
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Updates can follow each other quickly. A copy stays at least this long, so that the last good one is not lost to the next. */
const STAYS_MS = 7 * 24 * 60 * 60 * 1000;
/** All copies together take at most this many letters, about a fifth of what a browser gives a page. */
const MOST = 1_000_000;

const isCopy = (value: unknown): value is OlderCopy => {
  const copy = value as OlderCopy | null;
  return Number.isFinite(copy?.seed) && Number.isFinite(copy?.version) && Number.isFinite(copy?.at) && typeof copy?.text === "string";
};

export function olderCopies(store: Store): OlderCopy[] {
  try {
    const list: unknown = JSON.parse(store.getItem(OLDER_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter(isCopy) : [];
  } catch {
    return [];
  }
}

/** Gives up the oldest copy, to make room for a jar itself. Returns whether there was one. */
export function giveUpOldest(store: Store): boolean {
  const copies = olderCopies(store);
  if (copies.length === 0) return false;
  store.setItem(OLDER_KEY, JSON.stringify(copies.slice(1)));
  return true;
}

/** Puts a jar aside as it is, if this version of the game is about to write it in a newer format. */
export function keepOlder(store: Store, text: string, now: number): void {
  try {
    const { seed, version } = JSON.parse(text) as Record<string, unknown>;
    if (typeof seed !== "number" || typeof version !== "number" || version >= SAVE_VERSION) return;
    const copies = olderCopies(store);
    if (copies.some((copy) => copy.seed === seed && now - copy.at < STAYS_MS)) return;
    let kept = [...copies.filter((copy) => copy.seed !== seed), { seed, version, at: now, text }].sort((a, b) => a.at - b.at);
    const size = () => kept.reduce((sum, copy) => sum + copy.text.length, 0);
    while (kept.length > 1 && size() > MOST) kept = kept.slice(1);
    for (; kept.length > 0; kept = kept.slice(1)) {
      try {
        store.setItem(OLDER_KEY, JSON.stringify(kept));
        return;
      } catch {
        // Without room for all of them, the oldest goes first.
      }
    }
  } catch (error) {
    // The jar itself matters more than a copy of it.
    console.warn("Could not keep a copy of the jar from before the update.", error);
  }
}
