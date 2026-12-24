import type { Store } from "./storage";

/** Even asking for the storage throws when the browser blocks it, so it is only asked for when it is needed. */
export type GetStore = () => Pick<Store, "getItem" | "setItem">;
const browser: GetStore = () => window.localStorage;

/** The browser's storage, or one that is always empty and full where it is blocked. */
export function browserStore(): Store {
  try {
    return window.localStorage;
  } catch {
    return {
      getItem: () => null,
      setItem() {
        throw new Error("this browser keeps nothing");
      },
    };
  }
}

/**
 * Small things that this browser remembers beside the jars, such as a choice or
 * a name. Losing them loses nothing of a jar. With storage blocked, nothing is
 * remembered and what the player chose holds for as long as the page is open.
 */
export function readKept(key: string, getStore = browser): string | null {
  try {
    return getStore().getItem(key);
  } catch {
    return null;
  }
}

export function keep(key: string, value: string, getStore = browser): void {
  try {
    getStore().setItem(key, value);
  } catch {
    // It still holds for this visit.
  }
}

/** Something kept as JSON, or undefined when there is none or it can't be read. */
export function readKeptJson(key: string, getStore = browser): unknown {
  try {
    return JSON.parse(readKept(key, getStore) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

/** One thing for each jar, known by its seed. */
export function keptPerJar(key: string) {
  const all = (): Record<string, unknown> => {
    const kept = readKeptJson(key);
    return typeof kept === "object" ? (kept as Record<string, unknown>) : {};
  };
  return {
    read: (seed: number): unknown => all()[seed],
    keep: (seed: number, value: unknown): void => keep(key, JSON.stringify({ ...all(), [seed]: value })),
  };
}
