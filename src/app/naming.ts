import type { JarState } from "../sim/state";
import { keptPerJar } from "./kept";
import { nameOfJar, renameJar } from "./names";

/** Whoever comes back after this long has begun to care about the jar. */
const AWAY_MS = 60 * 60_000;
/** Everything else there may be to say on the first screen has had its turn by then. */
const FIRST_LOOK_MS = 6_000;
const LOOK_MS = 2_000;
/** The offer goes away by itself after this long. */
const READ_MS = 25_000;

const offered = keptPerJar("terrarium.nameOffered");

/** Whether this visit is the one in which the jar is offered a name. */
export const wantsName = ({ away, things, name, offered }: { away: number; things: number; name: string; offered: boolean }): boolean =>
  away >= AWAY_MS && things > 0 && !name.trim() && !offered;

interface Options {
  state: JarState;
  /** How long the player was away, in milliseconds. */
  away: number;
  /** Whether the jar is still showing something, which goes first. */
  waits(): boolean;
  /** The menu of the jar, where its name can be written at any time. */
  menu: HTMLDetailsElement;
  renamed(): void;
}

/** A line for the jar's name in its menu, and one quiet offer to use it, on the first return to a jar without a name. */
export function createNaming({ state, away, waits, menu, renamed }: Options) {
  const name = document.createElement("input");
  name.id = "jar-name";
  name.type = "text";
  name.maxLength = 40;
  name.placeholder = "Name this jar";
  name.setAttribute("aria-label", "Name of the jar");
  name.addEventListener("input", () => {
    renameJar(state.seed, name.value);
    renamed();
  });
  // Letters are for the name here, and not shortcuts of the game.
  name.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === "Escape") menu.open = false;
    event.stopPropagation();
  });
  menu.querySelector("summary")!.after(name);
  // The shelf and a postcard can name it as well.
  menu.addEventListener("toggle", () => {
    if (menu.open) name.value = nameOfJar(state.seed);
    else renamed();
  });

  if (!wantsName({ away, things: state.items.length, name: nameOfJar(state.seed), offered: offered.read(state.seed) === true })) return;

  const offer = document.createElement("p");
  offer.id = "name-offer";
  offer.setAttribute("role", "status");
  const yes = document.createElement("button");
  yes.type = "button";
  yes.textContent = "Give this jar a name";
  const no = document.createElement("button");
  no.type = "button";
  no.textContent = "×";
  no.setAttribute("aria-label", "Not now");
  offer.append(yes, no);
  no.addEventListener("click", () => offer.remove());
  yes.addEventListener("click", () => {
    offer.remove();
    menu.open = true;
    name.value = nameOfJar(state.seed);
    name.focus();
  });
  menu.addEventListener("toggle", () => offer.remove());

  /** Only one line at a time asks for the player's eyes. */
  const quiet = () =>
    !waits() && !document.hidden && !menu.open && !document.querySelector("#noticed:not([hidden]), #unsaved:not(:empty), dialog[open]") && !document.body.matches(".photographing, .shelving, .watching");
  let before = false;
  const look = () => {
    // One pause may only be the moment between two of the others.
    if (before && quiet()) {
      menu.after(offer);
      offered.keep(state.seed, true);
      window.setTimeout(() => offer.remove(), READ_MS);
      return;
    }
    before = quiet();
    window.setTimeout(look, LOOK_MS);
  };
  window.setTimeout(look, FIRST_LOOK_MS);
}
