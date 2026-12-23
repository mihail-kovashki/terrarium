import type { Item } from "../sim/items";
import { deserialize, serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import type { Store } from "./storage";
import { keep, readKept } from "./kept";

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
      keep(KEY, kept, getStore);
    },
    read() {
      const text = readKept(KEY, getStore) ?? kept;
      if (text === "") return [];
      const result = deserialize(text, 0);
      return result.ok ? result.state.items : [];
    },
  };
}
