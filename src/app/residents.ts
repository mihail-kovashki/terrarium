import type { ItemsView } from "../render/items";
import { isPlant, type Item } from "../sim/items";
import { foundAt, posesOf } from "../sim/residents";
import type { JarState } from "../sim/state";
import { RESTS, type Extra } from "./extras/extra";
import { keptPerJar } from "./kept";

/** After less time away than this, everybody is where they were. */
const AWAY_MS = 60 * 60_000;
/** For each jar: the figures that may live here, and what each was last found doing. */
const kept = keptPerJar("terrarium.residents");

type Homes = Record<string, string>;
function homesOf(state: Pick<JarState, "seed">): Homes {
  const read = kept.read(state.seed);
  return typeof read === "object" && read !== null ? { ...(read as Homes) } : {};
}

/** The models that may be needed to show who lives in a jar. */
export const modelsAtHome = (state: Pick<JarState, "seed" | "items">): string[] => {
  const homes = homesOf(state);
  return state.items.flatMap(({ id, model }) => (homes[id] ? posesOf(model) : []));
};

interface Options {
  state: JarState;
  items: ItemsView;
  /** How long the player was away, in milliseconds. */
  away: number;
  /** The hour that the player sees, from 0 up to 24. */
  hour(): number;
  fetch(models: readonly string[]): Promise<unknown>;
}

/**
 * The experiment "residents": a small figure that the player lets live in the
 * jar is found doing something else when they come back. It is a figurine, so
 * nobody ever sees it move. It stays on its spot, and the jar itself keeps it as
 * the player put it. As soon as they take it in hand it is that again.
 */
export function createResidents({ state, items, away, hour, fetch }: Options): Extra {
  const button = document.querySelector<HTMLButtonElement>("#lives")!;
  const homes = homesOf(state);
  let hidden: number | undefined;
  const save = () => kept.keep(state.seed, homes);
  const show = () => items.pose(state, new Map(Object.entries(homes).map(([id, model]) => [Number(id), model])));

  /** Finds everybody at whatever they do at this hour. */
  const lookIn = () => {
    for (const { id, model } of state.items) {
      if (!homes[id]) continue;
      const found = foundAt(model, hour());
      // Where there is no room for it, it stays as it is.
      if (found && items.fits(id, found)) homes[id] = found;
    }
    save();
  };
  for (const id of Object.keys(homes)) if (posesOf(state.items.find((item) => item.id === Number(id))?.model ?? null).length === 0) delete homes[id];
  if (away >= AWAY_MS) lookIn();
  show();

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") hidden = Date.now();
    else if (hidden !== undefined && Date.now() - hidden >= AWAY_MS) {
      lookIn();
      show();
    }
  });

  const chosen = (): Item | undefined => {
    const { selected } = items.attention;
    if (selected?.size !== 1) return undefined;
    const item = state.items.find(({ id }) => selected.has(id));
    return item && !isPlant(item.kind) && posesOf(item.model).length > 0 ? item : undefined;
  };
  button.addEventListener("click", () => {
    const item = chosen();
    if (!item) return;
    if (homes[item.id]) delete homes[item.id];
    else {
      homes[item.id] = item.model!;
      void fetch(posesOf(item.model));
    }
    save();
    show();
  });

  return {
    step() {
      const item = chosen();
      button.hidden = !item;
      if (item) button.setAttribute("aria-pressed", String(!!homes[item.id]));
      const { held, carried } = items.attention;
      for (const { id, model } of state.items) {
        if (!homes[id] || homes[id] === model || (id !== held && !carried?.has(id))) continue;
        homes[id] = model!;
        save();
        show();
      }
      return RESTS;
    },
  };
}
