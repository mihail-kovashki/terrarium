import { landscapeOf, LANDSCAPES } from "../landscape";
import { deserialize } from "../sim/save";
import { readKeptJson } from "./kept";
import { nameOfJar } from "./names";
import { ASIDE_PREFIX, BEFORE_KEY, readBefore, SAVE_KEY, type Store } from "./storage";

/** The names of those that the player has saved as a file, or has read about and closed. */
const DEALT_KEY = "terrarium.unreadableKnown";

/** A jar that this version of the game can't read. */
export interface Unread {
  /** Exactly what is kept, letter for letter. */
  text: string;
  /** A later version of the game wrote it, so that one can read it. */
  newer: boolean;
  /** When it was put aside, or undefined while it is still in its old place because there was no room. */
  since: number | undefined;
  /** Doesn't speak of it again. */
  dealtWith(): void;
}

/** Where jars were put aside. */
const asides = (store: Store): string[] => Array.from({ length: store.length ?? 0 }, (_, i) => store.key?.(i) ?? "").filter((name) => name.startsWith(ASIDE_PREFIX));
const since = (name: string): number => Number(name.slice(ASIDE_PREFIX.length));

/** One that belongs on the shelf, but can't be shown there. */
export interface Missing extends Pick<Unread, "text" | "newer" | "since"> {
  /** What it is called, as far as that can still be read. */
  name: string;
}

/** All jars but the open one that can't be read, whether they were on the shelf or were put aside. */
export function missingOnShelf(getStore: () => Store, now: number): Missing[] {
  try {
    const store = getStore();
    const found = new Map<string, Missing>();
    const look = (text: string | null, since?: number, name?: string) => {
      if (text === null || found.has(text)) return;
      const read = deserialize(text, now);
      if (!read.ok) found.set(text, { text, newer: read.newer, since, name: name ?? nameIn(text) });
    };
    let shelf: string[] = [];
    try {
      shelf = readBefore(store);
    } catch {
      // Then not even the list can be read, and all of them are missing at once.
      look(store.getItem(BEFORE_KEY), undefined, "Your other jars");
    }
    for (const text of shelf) look(text);
    for (const name of asides(store).sort((a, b) => since(a) - since(b))) look(store.getItem(name), since(name));
    return [...found.values()];
  } catch (error) {
    console.warn("Could not look for jars that can't be read.", error);
    return [];
  }
}

/** The name that the player gave it, or else that of its landscape. */
function nameIn(text: string): string {
  try {
    const { seed, landscape } = JSON.parse(text) as Record<string, unknown>;
    const given = typeof seed === "number" ? nameOfJar(seed) : "";
    return given || (typeof landscape === "string" && LANDSCAPES.has(landscape) ? landscapeOf(landscape).label : "A jar");
  } catch {
    return "A jar";
  }
}

/** The latest jar that can't be read and that nobody has dealt with yet. */
export function findUnread(getStore: () => Store, now: number): Unread | undefined {
  try {
    const store = getStore();
    const known = readKeptJson(DEALT_KEY, () => store);
    const dealt: unknown[] = Array.isArray(known) ? known : [];
    const aside = asides(store).filter((name) => !dealt.includes(name));
    // The one in the old place is the reason why the jar is empty, so it comes first.
    for (const name of [SAVE_KEY, ...aside.sort((a, b) => since(b) - since(a))]) {
      const text = store.getItem(name);
      if (text === null) continue;
      const read = deserialize(text, now);
      if (read.ok) continue;
      return {
        text,
        newer: read.newer === true,
        since: name === SAVE_KEY ? undefined : since(name),
        dealtWith() {
          // The jar itself stays where it is. In its old place it goes on being the reason why nothing is saved.
          if (name === SAVE_KEY) return;
          try {
            store.setItem(DEALT_KEY, JSON.stringify([...dealt, name]));
          } catch {
            // Then it is spoken of once more.
          }
        },
      };
    }
  } catch (error) {
    console.warn("Could not look for jars that can't be read.", error);
  }
  return undefined;
}

/** What to say about it, on the visit on which an empty jar came up in its place and on later ones. */
export function wordsAbout({ newer }: Pick<Unread, "newer">, justNow: boolean): string {
  if (justNow) return newer ? "Your jar is kept, but only the newer version of the game can show it." : "Your jar couldn't be read, so here is an empty one. Yours is kept as it was.";
  return newer ? "A jar of yours is still kept here, but only the newer version of the game can show it." : "A jar of yours couldn't be read. It is still kept here as it was.";
}
