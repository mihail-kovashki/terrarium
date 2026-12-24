import { FIRST_LANDSCAPE } from "../landscape";
import { isPlant } from "../sim/items";
import type { JarState } from "../sim/state";
import { keep, readKept } from "./kept";
import type { Notice } from "./notice";
import { isQuiet } from "./quiet";

const BEGUN = "terrarium.begun";
const TOLD = "terrarium.toldAboutGrowing";

/** With this many things in it, a jar is worth coming back to. */
const FEW = 3;
const LOOK_MS = 1_000;
/** The jar has had this long to be looked at before a word is said about it. Some leave after ten seconds, and it is what they should know. */
const AFTER_MS = 3_000;
/** Whoever turned away sooner than this may not have read the line, and hears it again. */
const READ_MS = 4_000;

const LINE = "Your jar grows while you’re away, and it is kept in this browser.";

type Jar = Pick<JarState, "items" | "landscape">;

/** Whether nobody has done anything in this browser yet. */
export const isNewcomer = ({ items, landscape }: Jar, { others, begun }: { others: boolean; begun: boolean }): boolean =>
  items.length === 0 && landscape === FIRST_LANDSCAPE && !others && !begun;

/** Whether the jar holds something that will have grown by the next visit. */
export const isWorthReturning = (state: Pick<JarState, "items">): boolean => state.items.length >= FEW && state.items.some(({ kind }) => isPlant(kind));

interface Options {
  state: JarState;
  /** Whether other jars are kept in this browser. */
  others: boolean;
  /** Whether this visit begins with what grew meanwhile, which says it better than words. */
  sawGrowth: boolean;
  plant(): void;
  chooseLandscape(): void;
  notice: Notice;
  /** Whether the player is in the middle of something. */
  busy(): boolean;
}

/** The first minute of somebody to whom nobody explains anything. */
export function createWelcome({ state, others, sawGrowth, plant, chooseLandscape, notice, busy }: Options) {
  if (isNewcomer(state, { others, begun: readKept(BEGUN) !== null })) ask(plant, chooseLandscape);
  if (sawGrowth) growingIsKnown();
  tellOnce(state, notice, busy);

  return {
    /** What there is to do besides planting waits until the first thing stands in the jar. */
    refresh() {
      if (state.items.length > 0) document.body.classList.remove("newcomer");
    },
  };
}

/** Two ways to begin, alike in size, and a quiet third. Escape leaves the bare jar with its usual hint. */
function ask(plant: () => void, chooseLandscape: () => void) {
  const dialog = document.createElement("dialog");
  dialog.id = "welcome";
  dialog.setAttribute("aria-labelledby", "welcome-title");
  const title = document.createElement("h2");
  title.id = "welcome-title";
  title.textContent = "How would you like to begin?";
  const ways = document.createElement("div");
  ways.className = "ways";

  const button = (press: () => void, ...inside: (Node | string)[]) => {
    const made = document.createElement("button");
    made.type = "button";
    made.append(...inside);
    made.addEventListener("click", () => {
      keep(BEGUN, "yes");
      dialog.close();
      press();
    });
    return made;
  };
  const way = (picture: string, label: string, about: string, press: () => void) => {
    const image = document.createElement("img");
    image.src = `welcome/${picture}.webp`;
    image.alt = "";
    image.width = image.height = 480;
    const name = document.createElement("strong");
    name.textContent = label;
    const words = document.createElement("span");
    words.textContent = about;
    ways.append(button(press, image, name, words));
  };
  way("planted", "A planted jar", "Move or add whatever you like", plant);
  way("empty", "An empty jar", "Plant it all yourself", () => document.body.classList.add("newcomer"));
  const other = button(chooseLandscape, "or choose another landscape");
  other.className = "other";

  dialog.append(title, ways, other);
  // Shortcuts of the game shouldn't reach the jar behind it.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("close", () => dialog.remove());
  dialog.tabIndex = -1;
  document.body.append(dialog);
  dialog.showModal();
  // It would begin at the first of the two, and the ring around that would look like advice.
  dialog.focus();
}

/** Somebody else has just said it, such as the note that comes with a gift. */
export const growingIsKnown = (): void => keep(TOLD, "yes");

/** Says a single time in this browser why to come back, once there is something to come back to. */
function tellOnce(state: JarState, notice: Notice, busy: () => boolean) {
  let since: number | undefined;
  const look = () => {
    if (readKept(TOLD) !== null) return;
    const now = Date.now();
    since = isWorthReturning(state) ? (since ?? now) : undefined;
    if (since === undefined || now - since < AFTER_MS || busy() || !isQuiet()) return void window.setTimeout(look, LOOK_MS);
    notice.say(LINE, []);
    window.setTimeout(() => {
      if (notice.busy) return keep(TOLD, "yes");
      since = undefined;
      look();
    }, READ_MS);
  };
  look();
}
