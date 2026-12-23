/**
 * Experiments that stay off until the owner has seen them. Each is one line
 * here. Switch one on under Time, or with ?try=name in the address.
 */
export interface Tryout {
  name: string;
  label: string;
}

export const TRYOUTS: readonly Tryout[] = [
  { name: "grow", label: "Watch it grow" },
  { name: "water", label: "Still water" },
  { name: "visitors", label: "Visitors" },
  { name: "day", label: "Day and night" },
  { name: "tank", label: "Aquarium" },
  { name: "dew", label: "Dew and mist" },
  { name: "shelf", label: "A shelf of jars" },
];

const KEY = "terrarium.try";

type Store = Pick<Storage, "getItem" | "setItem">;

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
    on: (name) => now.has(name),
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
  for (const { name, label } of list) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(tryouts.on(name)));
    button.addEventListener("click", () => {
      tryouts.set(name, !tryouts.on(name));
      reload();
    });
    group.append(button);
  }
}
