import { deserialize, serialize } from "../sim/save";
import { FIRST_LANDSCAPE, newJar, PICTURE_SEED } from "../landscape";
import type { JarState } from "../sim/state";
import { LAST_LOOK } from "./waiting";
import { giveUpOldest, keepOlder, olderCopies, type OlderCopy } from "./olderCopies";

export const SAVE_KEY = "terrarium.save";
export const ASIDE_PREFIX = "terrarium.unreadable.";
/** Jars that were replaced by another, as a list of saves with the latest last. */
export const BEFORE_KEY = "terrarium.before";

/** The part of localStorage we use, so tests can pass a stand-in. */
export type Store = Pick<Storage, "getItem" | "setItem"> & Partial<Pick<Storage, "key" | "length" | "removeItem">>;

/** Two tabs that write within this time cannot have read each other's jar: opening it takes one of them longer. */
const SAME_MOMENT_MS = 1000;

/** What came of putting another jar in place of this one. Only "opened" changes anything. */
export type Swap = "opened" | "not a jar" | "newer" | "not kept" | "gone";

/** What came of jars from a file that holds several. */
export interface Received {
  /** How many are on the shelf now that were not there. */
  came: number;
  /** How many were here already, exactly like that. */
  known: number;
  /** How many this version of the game can't open, because a newer one wrote them. */
  newer: number;
  broken: number;
}

/** A jar on the shelf. */
export interface Shelved {
  /** The jar as it is kept, for taking it down. Its place in the list may change, because another window has the same shelf. */
  text: string;
  state: JarState;
}

export interface OpenedJar {
  state: JarState;
  /** Why the jar that was here is not the one that shows, if it could not be read. */
  unread?: "newer" | "broken" | undefined;
  /**
   * Writes the jar, unless that could lose another save. False means that this
   * jar is not being kept.
   */
  save(state: JarState): boolean;
  /** Puts the jar from a file in place of this one, which is kept. Reload afterwards. */
  open(text: string, current: JarState, now: number): Swap;
  /**
   * For a tab that is out of date: puts its jar on the shelf when something was
   * done in it that is not in the save, or else it would be lost. `since` is when
   * this tab first heard of the other's save.
   */
  keepAside(current: JarState, since: number): "nothing" | "kept" | "not kept";
  hasBefore(): boolean;
  /** Every jar as text, this one first and then the shelf, latest first. A jar nobody has touched is left out when there are others. */
  all(current: JarState): string[];
  /** Puts jars from a file on the shelf, beside whatever is there. Either all that can be read are kept or none, and then it returns nothing. */
  receive(texts: readonly string[], current: JarState, now: number): Received | undefined;
  /** This jar as it was before the game first wrote it in a newer format, if there is such a copy. */
  older(): OlderCopy | undefined;
  /** The jars that were replaced and are kept, latest first. One that cannot be read is left out. */
  shelf(now: number): Shelved[];
  /** Swaps this jar with one from the shelf, unless another window has taken that away. Reload afterwards. */
  takeFromShelf(wanted: Shelved, current: JarState, now: number): Swap;
  /**
   * Swaps this jar with the one it replaced. This one goes to the far end of the
   * list, so going back again and again comes round to every jar. Reload afterwards.
   */
  goBack(current: JarState, now: number): Swap;
}

/** The saved jar if there is a readable one, only to look at. */
export function peekJar(getStore: () => Store, now: number): JarState | undefined {
  try {
    const result = deserialize(getStore().getItem(SAVE_KEY) ?? "", now);
    return result.ok ? result.state : undefined;
  } catch {
    // Without storage there is no jar to look at.
    return undefined;
  }
}

/**
 * Opens the saved jar, or a fresh one if there is none. A save that cannot be
 * read is copied to its own key first. If even that fails, the original is left
 * alone and this visit is not saved, because losing a jar is worse than losing
 * a visit.
 */
export function openJar(getStore: () => Store, now: number, newSeed: number): OpenedJar {
  let writable = true;
  let store: Store | undefined;
  let state: JarState | undefined;
  let unread: OpenedJar["unread"];
  /** What this tab last read or wrote. Anything else in its place came from another tab. */
  let known: string | null = null;
  /** When this tab last wrote. */
  let wrote = -Infinity;
  /** Whether what this tab holds was put on the shelf, so that it has nothing more to keep. */
  let done = false;

  const write = (key: string, value: string): void => writeTo(store!, key, value);

  try {
    // Even asking for the storage throws when the browser blocks it.
    store = getStore();
    const text = store.getItem(SAVE_KEY);
    known = text;
    if (text !== null) {
      const result = deserialize(text, now);
      if (result.ok) {
        state = result.state;
        keepOlder(store, text, now);
      } else {
        console.warn(`Could not read the saved jar: ${result.reason}`);
        unread = result.newer ? "newer" : "broken";
        writable = false;
        write(ASIDE_PREFIX + now, text);
        writable = true;
      }
    }
  } catch (error) {
    writable = false;
    console.warn("This visit will not be saved.", error);
  }

  if (store && writable) bringBack(store, now);

  /** Whether another tab has saved, and something was done in this one that is in no save. `since` as for `keepAside`. */
  const hasOwnWork = (current: JarState, since: number): boolean => {
    // This visit is not being kept, or its jar was put on the shelf already.
    if (!writable || !store || done) return false;
    const saved = store.getItem(SAVE_KEY);
    if (saved === known || isUntouched(current)) return false;
    const mine = workIn(current);
    const has = (text: string | null) => {
      const read = deserialize(text ?? "", current.lastSeen);
      return read.ok && workIn(read.state) === mine;
    };
    if (has(saved)) return false;
    // Saved once, and the other tab went on from there. But when both wrote at the same moment, it never saw this.
    return since - wrote <= SAME_MOMENT_MS || !has(known);
  };

  /**
   * Keeps the present jar, then puts another in its place: the one given, or the
   * last one that was replaced. The order matters. Being cut short may leave a
   * jar in two places, but never in none.
   */
  function swap(current: JarState, now: number, given?: string, wanted?: Shelved): Swap {
    try {
      if (!store) return "not kept";
      const before = readBefore(store);
      const at = wanted && before.indexOf(wanted.text);
      if (at === -1) return "gone";
      const text = given ?? before.at(at ?? -1);
      if (text === undefined) return "not a jar";
      const next = deserialize(text, now);
      if (!next.ok) return next.newer ? "newer" : "not a jar";

      // A file is a copy already. One from the shelf is about to be written anew.
      if (given === undefined) keepOlder(store, text, now);

      const saved = store.getItem(SAVE_KEY);
      const fromAnotherTab = saved !== null && saved !== known;
      // An unreadable save that could not be copied earlier gets another try.
      if (!writable && saved !== null && !fromAnotherTab) write(ASIDE_PREFIX + now, saved);

      const mine = serialize(current);
      // Looking through the landscapes would otherwise fill the shelf with bare jars.
      const kept = fromAnotherTab ? [saved, ...(hasOwnWork(current, Date.now()) ? [mine] : [])] : isUntouched(current) ? [] : [mine];
      write(BEFORE_KEY, JSON.stringify([...before, ...kept]));
      try {
        write(SAVE_KEY, serialize(next.state));
      } catch (error) {
        write(BEFORE_KEY, JSON.stringify(before));
        throw error;
      }
      // This tab still holds the old jar, and must not write it over the new one.
      known = null;
      done = true;
      if (given === undefined) {
        try {
          // Going back goes round the whole list. Taking one from the shelf puts this one in reach of going back.
          const rest = at === undefined ? [...kept, ...before.slice(0, -1)] : [...before.filter((_, i) => i !== at), ...kept];
          write(BEFORE_KEY, JSON.stringify(rest));
        } catch {
          // The jar just opened stays in the list too, which loses nothing.
        }
      }
      return "opened";
    } catch (error) {
      console.warn("Could not keep the present jar, so it stays.", error);
      return "not kept";
    }
  }

  return {
    state: state ?? newJar(FIRST_LANDSCAPE, newSeed, now),
    unread,
    save(next) {
      if (!writable || !store) return false;
      try {
        const saved = store.getItem(SAVE_KEY);
        // Something newer is there, and this tab is about to open it.
        if (saved !== null && saved !== known) return true;
        const text = serialize(next);
        // Whatever went wrong, the last jar that can be read is not given up for one that can't.
        const written = deserialize(text, next.lastSeen);
        if (!written.ok) throw new Error(`the jar could not be read again: ${written.reason}`);
        write(SAVE_KEY, text);
        known = text;
        wrote = Date.now();
        return true;
      } catch (error) {
        console.warn("Could not save the jar.", error);
        return false;
      }
    },
    keepAside(current, since) {
      try {
        if (!store || !hasOwnWork(current, since)) return "nothing";
        write(BEFORE_KEY, JSON.stringify([...readBefore(store), serialize(current)]));
        known = null;
        done = true;
        return "kept";
      } catch (error) {
        console.warn("Could not put this jar on the shelf.", error);
        return "not kept";
      }
    },
    open: (text, current, now) => swap(current, now, text),
    goBack: (current, now) => swap(current, now),
    takeFromShelf: (wanted, current, now) => swap(current, now, undefined, wanted),
    shelf(now) {
      try {
        if (!store) return [];
        return readBefore(store)
          .flatMap((text) => {
            const read = deserialize(text, now);
            return read.ok ? [{ text, state: read.state }] : [];
          })
          .reverse();
      } catch {
        return [];
      }
    },
    older() {
      const seed = state?.seed;
      return store && seed !== undefined ? olderCopies(store).find((copy) => copy.seed === seed) : undefined;
    },
    all(current) {
      let others: string[] = [];
      try {
        if (store) others = readBefore(store).reverse();
      } catch (error) {
        console.warn("The other jars could not be read.", error);
      }
      return others.length > 0 && isUntouched(current) ? others : [serialize(current), ...others];
    },
    receive(texts, current, now) {
      try {
        if (!store) return undefined;
        const before = readBefore(store);
        const here = new Set([workIn(current)]);
        for (const text of before) {
          const read = deserialize(text, now);
          if (read.ok) here.add(workIn(read.state));
        }
        const received: Received = { came: 0, known: 0, newer: 0, broken: 0 };
        const coming: string[] = [];
        for (const text of texts) {
          const read = deserialize(text, now);
          if (!read.ok) received[read.newer ? "newer" : "broken"] += 1;
          else if (here.has(workIn(read.state))) received.known += 1;
          else {
            here.add(workIn(read.state));
            coming.push(serialize(read.state));
            received.came += 1;
          }
        }
        // The latest is last on the shelf. Copies from before an update don't give way to these, because the file is still there.
        if (coming.length > 0) store.setItem(BEFORE_KEY, JSON.stringify([...before, ...coming.reverse()]));
        return received;
      } catch (error) {
        console.warn("The jars from the file could not be kept.", error);
        return undefined;
      }
    },
    hasBefore() {
      try {
        return store !== undefined && readBefore(store).length > 0;
      } catch {
        return false;
      }
    },
  };
}

/**
 * Puts jars that could not be read once on the shelf, now that they can be. It
 * happens when an earlier version of the game met a jar from a later one.
 */
function bringBack(store: Store, now: number): void {
  try {
    if (!store.key || !store.removeItem) return;
    const names = Array.from({ length: store.length ?? 0 }, (_, i) => store.key!(i) ?? "").filter((name) => name.startsWith(ASIDE_PREFIX));
    for (const name of names) {
      const text = store.getItem(name);
      if (text === null || !deserialize(text, now).ok) continue;
      const before = readBefore(store);
      if (!before.includes(text)) store.setItem(BEFORE_KEY, JSON.stringify([...before, text]));
      // Only once it is on the shelf.
      store.removeItem(name);
    }
  } catch (error) {
    console.warn("A jar that was put aside stays where it is.", error);
  }
}

/** Everything in a jar that the player did, without what time does by itself or where it is looked at from. */
export function workIn(state: JarState): string {
  const items = state.items.map((item) => ({ ...item, age: 0 }));
  const words = state.pages.map((page) => page.words).filter(Boolean);
  return JSON.stringify(words) + serialize({ ...state, items, pages: [], finds: [], age: 0, livedTo: 0, lastSeen: 0, nextId: 0, view: state.soil.vessel.view });
}

/** Writes a jar. When there is no room, the last picture gives way first, and then copies from before an update. */
export function writeTo(store: Store, key: string, value: string): void {
  for (;;) {
    try {
      return store.setItem(key, value);
    } catch (error) {
      // How a jar looked last is only for show.
      if (store.getItem(LAST_LOOK)) store.setItem(LAST_LOOK, "");
      else if (!giveUpOldest(store)) throw error;
    }
  }
}

/** Whether a jar is still exactly as it started, apart from its age and where it is looked at from. */
export function isUntouched(state: JarState): boolean {
  // A page without words says nothing that the jar itself doesn't.
  const pages = state.pages.some(({ words }) => words !== "") ? state.pages : [];
  // Jars used to have a ground of their own, made from their own seed.
  return [PICTURE_SEED, state.seed].some((groundSeed) =>
    [false, true].some((withArt) => {
      const fresh = newJar(state.landscape, state.seed, state.lastSeen, state.soil.vessel, withArt, groundSeed);
      return serialize({ ...state, pages, view: fresh.view, age: fresh.age }) === serialize(fresh);
    }),
  );
}

export function readBefore(store: Store): string[] {
  const text = store.getItem(BEFORE_KEY);
  const list: unknown = text === null ? [] : JSON.parse(text);
  if (!Array.isArray(list) || !list.every((jar) => typeof jar === "string")) {
    throw new Error("the list of earlier jars is not readable");
  }
  return list;
}
