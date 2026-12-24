import type { Extra } from "./extras/extra";
import type { Game } from "./game";
import { isWhole } from "./release";
import type { Store } from "./storage";
import { TRY_KEY as KEY } from "./tried";

/**
 * Experiments that stay off until the owner has seen them. Each is one file in
 * `tries`, and its file's name is its switch, which players' browsers remember.
 * Switch one on under Time, or with ?try=name in the address.
 */
export interface Try {
  /** Where it stands in the list, from low to high. Two may have the same. */
  place: number;
  label: string;
  /** Where to look once it is on. */
  where: string;
  /** The same with the experiment "bench", where that is another place. */
  onBench?: string;
  /** Not ready for `together` yet. */
  apart?: boolean;
  /** Makes what it adds to the game, once, when it is switched on. Some have nothing to add in some jars. */
  make?(game: Game): Extra | undefined;
}

export interface Tryout extends Try {
  name: string;
}

/** Switches on every experiment that is not `apart`, and shows the game as if none of them were one. */
const TOGETHER = "together";

/** Found by themselves, so that two new ones never change the same line. */
const files = import.meta.glob<{ default: Try }>("./tries/*.ts", { eager: true });

export const TRYOUTS: readonly Tryout[] = Object.entries(files)
  .map(([path, { default: about }]) => ({ name: path.slice("./tries/".length, -".ts".length), ...about }))
  .sort((a, b) => a.place - b.place || (a.name < b.name ? -1 : 1));

/** Set while the page loads again after a switch, so that the panel can open where it was. */
const SWITCHED = "terrarium.switched";

export interface Tryouts {
  /** Whether this is the whole game, where nobody is told that anything is being tried. */
  readonly whole: boolean;
  on(name: string): boolean;
  /** Takes effect when the page is loaded again. */
  set(name: string, on: boolean): void;
}

/** The address wins over what was chosen before, and is remembered. Without storage, only the address counts. */
export function readTryouts(getStore: () => Store, search: string, whole = isWhole(search)): Tryouts {
  const split = (text: string) => new Set(text.split(",").filter(Boolean));
  let store: Store | undefined;
  let chosen = new Set<string>();
  try {
    store = getStore();
    chosen = split(store.getItem(KEY) ?? "");
  } catch {
    // Storage is blocked, so nothing is remembered.
  }
  const keep = () => {
    try {
      store?.setItem(KEY, [...chosen].join(","));
    } catch {
      // It still holds for this visit.
    }
  };
  const asked = new URLSearchParams(search).get("try");
  if (asked !== null) {
    chosen = split(asked);
    keep();
  }
  // Later changes wait for the next visit.
  const now = new Set(chosen);
  return {
    whole,
    on: (name) => now.has(name) || ((whole || now.has(TOGETHER)) && TRYOUTS.some((one) => one.name === name && !one.apart)),
    set(name, on) {
      if (on) chosen.add(name);
      else chosen.delete(name);
      keep();
    },
  };
}

/** What the experiments that are switched on add to the game. */
export function makeExtras(tryouts: Tryouts, game: Game): readonly Extra[] {
  return TRYOUTS.flatMap(({ name, make }) => (make && tryouts.on(name) ? (make(game) ?? []) : []));
}

/** Lists the experiments under Time. With none, nothing shows. */
export function showTryouts(
  tryouts: Tryouts,
  reload: () => void,
  list: readonly Omit<Tryout, "place">[] = TRYOUTS,
): void {
  const group = document.querySelector<HTMLElement>("#try")!;
  group.hidden = tryouts.whole || list.length === 0;
  const together = tryouts.on(TOGETHER);
  // Hurrying time along is for testing, and comes back with the list.
  document.body.classList.toggle("together", together);
  if (tryouts.whole) return;
  if (together) {
    group.querySelector("h3")!.textContent = "The whole game, before it is final";
    list = [{ name: TOGETHER, label: "Back to the game as it is", where: "Everything goes back to how it was before" }];
  }
  let switched: string | null = null;
  try {
    switched = window.sessionStorage.getItem(SWITCHED);
    if (switched) group.closest("details")!.open = true;
    window.sessionStorage.removeItem(SWITCHED);
  } catch {
    // The panel stays closed, as on any other visit.
  }
  for (const { name, label, where } of list) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.title = where;
    if (!together) button.setAttribute("aria-pressed", String(tryouts.on(name)));
    button.addEventListener("click", () => {
      tryouts.set(name, !tryouts.on(name));
      try {
        window.sessionStorage.setItem(SWITCHED, name);
      } catch {
        // Only the panel would be closed afterwards.
      }
      reload();
    });
    group.append(button);
  }
  // Only the newest is explained, because with a line for each the panel was taller than the window.
  const newest = list.find(({ name }) => name === switched && tryouts.on(name));
  if (!newest) return;
  const line = document.createElement("small");
  const where = (tryouts.on("bench") && newest.onBench) || newest.where;
  line.textContent = `${newest.label}: ${where[0]!.toLowerCase()}${where.slice(1)}`;
  group.append(line);
}
