import { deserialize, serialize } from "../sim/save";
import { createJar, type JarState } from "../sim/state";

export const SAVE_KEY = "terrarium.save";
export const ASIDE_PREFIX = "terrarium.unreadable.";

/** The part of localStorage we use, so tests can pass a stand-in. */
export type Store = Pick<Storage, "getItem" | "setItem">;

export interface OpenedJar {
  state: JarState;
  /** Writes the jar. Does nothing when writing could lose an older save. */
  save(state: JarState): void;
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

  try {
    // Even asking for the storage throws when the browser blocks it.
    store = getStore();
    const text = store.getItem(SAVE_KEY);
    if (text !== null) {
      const result = deserialize(text, now);
      if (result.ok) {
        state = result.state;
      } else {
        console.warn(`Could not read the saved jar: ${result.reason}`);
        writable = false;
        store.setItem(ASIDE_PREFIX + now, text);
        writable = true;
      }
    }
  } catch (error) {
    writable = false;
    console.warn("This visit will not be saved.", error);
  }

  return {
    state: state ?? createJar(newSeed, now),
    save(next) {
      if (!writable) return;
      try {
        store?.setItem(SAVE_KEY, serialize(next));
      } catch (error) {
        console.warn("Could not save the jar.", error);
      }
    },
  };
}
