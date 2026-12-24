import type { Store } from "./storage";

/**
 * Experiments that stay off until the owner has seen them. Each is one line
 * here. Switch one on under Time, or with ?try=name in the address.
 */
export interface Tryout {
  name: string;
  label: string;
  /** Where to look once it is on. */
  where: string;
  /** The same with the experiment "bench", where that is another place. */
  onBench?: string;
  /** Not ready for `together` yet. */
  apart?: boolean;
}

/** Switches on every experiment that is not `apart`, and shows the game as if none of them were one. */
const TOGETHER = "together";

export const TRYOUTS: readonly Tryout[] = [
  { name: TOGETHER, label: "All as one game", where: "Everything is in its place, and nothing is called an experiment" },
  { name: "bench", label: "The new bench", where: "Everything lies at the bottom now, in drawers" },
  { name: "return", label: "See what grew", where: "Come back after an hour or more, and watch" },
  { name: "grow", label: "Watch it grow", where: "It is in the Jar menu", onBench: "Beside Save when you take a picture (P)" },
  { name: "water", label: "Still water", where: "Set its height under Ground", onBench: "Set its height in the Water drawer" },
  { name: "visitors", label: "Visitors", where: "They like a planted jar, and change by the day" },
  { name: "day", label: "Day and night", where: "Follows the clock, or the slider above", onBench: "Follows the clock, or the slider in the Time drawer" },
  { name: "seasons", label: "Seasons", where: "Choose one above. Each kind of place has a year of its own", onBench: "Choose one in the Time drawer. Each kind of place has a year of its own" },
  { name: "tank", label: "Aquarium", where: "Choose it with a new jar" },
  { name: "layers", label: "Layers of sand", where: "Pour them with Layers, behind Ground", onBench: "Pour them with Layers, in the Ground drawer" },
  { name: "dew", label: "Dew and mist", where: "In the morning, or with Mist, behind Ground", onBench: "In the morning, or with Mist in the Water drawer" },
  { name: "sounds", label: "Sounds of the place", where: "Birds by day, crickets by night. M turns all sound off" },
  { name: "life", label: "Life of its own", where: "Come back tomorrow, or skip a day above" },
  { name: "remember", label: "What it remembers", where: "In the Jar menu: the jar on its first day, after a week, a month and a year" },
  { name: "guests", label: "Who comes to your jar", where: "Open flowers, water, old wood, dark moss and mist each bring someone", apart: true },
  { name: "hands", label: "Work by hand", where: "Press and hold to plant with tweezers, and try the spoon behind Ground" },
  { name: "touch", label: "Sounds of the hand", where: "With Work by hand: the spoon, the rake, the spray and the cloth, recorded for real", apart: true },
  { name: "young", label: "Start young", where: "A new planted jar has its growing still ahead" },
  { name: "year", label: "A year in the jar", where: "Trees, ferns, moss, vines and cacti grow old, slowly, once they are two weeks old" },
  { name: "copies", label: "A word about copies", where: "In Safari only, once, when a jar is three days old" },
  { name: "film", label: "Film", where: "Beside Save when you take a picture (P)" },
];

const KEY = "terrarium.try";
/** Set while the page loads again after a switch, so that the panel can open where it was. */
const SWITCHED = "terrarium.switched";

export interface Tryouts {
  on(name: string): boolean;
  /** Takes effect when the page is loaded again. */
  set(name: string, on: boolean): void;
}

/** The address wins over what was chosen before, and is remembered. Without storage, only the address counts. */
export function readTryouts(getStore: () => Store, search: string): Tryouts {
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
    on: (name) => now.has(name) || (now.has(TOGETHER) && TRYOUTS.some((one) => one.name === name && !one.apart)),
    set(name, on) {
      if (on) chosen.add(name);
      else chosen.delete(name);
      keep();
    },
  };
}

/** Lists the experiments under Time. With none, nothing shows. */
export function showTryouts(
  tryouts: Tryouts,
  reload: () => void,
  list: readonly Tryout[] = TRYOUTS,
): void {
  const group = document.querySelector<HTMLElement>("#try")!;
  group.hidden = list.length === 0;
  const together = tryouts.on(TOGETHER);
  // Hurrying time along is for testing, and comes back with the list.
  document.body.classList.toggle("together", together);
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
