import type { Item } from "../sim/items";
import { deserialize, serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import type { Store } from "./storage";

const KEY = "terrarium.clipboard";

export interface Clipboard {
  /** Keeps the things in this jar. */
  write(jar: JarState): void;
  read(): readonly Item[];
}

/**
 * Holds what was copied, also for other jars and later visits. It is stored as
 * a jar with only those things in it, so it is read as carefully as a save.
 */
export function createClipboard(getStore: () => Store): Clipboard {
  /** For browsers that block storage. It then lasts as long as the page. */
  let kept = "";
  return {
    write(jar) {
      kept = serialize(jar);
      try {
        getStore().setItem(KEY, kept);
      } catch {
        // It can still be pasted on this page.
      }
    },
    read() {
      let text = kept;
      try {
        text = getStore().getItem(KEY) ?? kept;
      } catch {
        // Whatever was copied on this page will do.
      }
      if (text === "") return [];
      const result = deserialize(text, 0);
      return result.ok ? result.state.items : [];
    },
  };
}
