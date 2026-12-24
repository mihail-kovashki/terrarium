import { isPlant } from "../sim/items";
import type { JarState } from "../sim/state";
import { askedHow, askHow, looksNew } from "./beginning";
import { keep, readKept } from "./kept";
import type { Notice } from "./notice";
import { isGiving, isQuiet } from "./quiet";
import { waitFor } from "./waiting";
import { placeHere, wayBack } from "./wayBack";

const TOLD = "terrarium.toldAboutGrowing";

/** With this many things in it, a jar is worth coming back to. */
const FEW = 3;
const LOOK_MS = 1_000;
/** The jar has had this long to be looked at before a word is said about it. Some leave after ten seconds, and it is what they should know. */
const AFTER_MS = 3_000;
/** Whoever turned away sooner than this may not have read the line, and hears it again. */
const READ_MS = 4_000;

/** Whether the jar holds something that will have grown by the next visit. */
export const isWorthReturning = (state: Pick<JarState, "items">): boolean => state.items.length >= FEW && state.items.some(({ kind }) => isPlant(kind));

interface Options {
  state: JarState;
  /** Whether this visit begins with what grew meanwhile, which says it better than words. */
  sawGrowth: boolean;
  plant(): Promise<void>;
  chooseLandscape(): void;
  notice: Notice;
  /** Whether the player is in the middle of something. */
  busy(): boolean;
}

/** The first minute of somebody to whom nobody explains anything. */
export function createWelcome({ state, sawGrowth, plant, chooseLandscape, notice, busy }: Options) {
  // Usually it was asked long before there was a jar.
  const answer = askedHow() ?? (state.items.length === 0 && looksNew() ? askHow() : undefined);
  void answer?.then((way) => {
    if (way === "planted") waitFor(plant());
    else if (way === "landscape") chooseLandscape();
    // By now something may stand in the jar, because its buttons work beside a closed question.
    else if (way === "empty" && state.items.length === 0) document.body.classList.add("newcomer");
  });
  if (sawGrowth) keep(TOLD, "yes");
  tellOnce(state, notice, busy);

  return {
    /** What there is to do besides planting waits until the first thing stands in the jar. */
    refresh() {
      if (state.items.length > 0) document.body.classList.remove("newcomer");
    },
  };
}

/** The jar on the table will be gone with this page. */
let forgotten = false;
export const keepsNothing = (): void => void (forgotten = true);

/** Says a single time in this browser why to come back, once there is something to come back to. */
function tellOnce(state: JarState, notice: Notice, busy: () => boolean) {
  let since: number | undefined;
  const look = () => {
    if (forgotten || readKept(TOLD) !== null) return;
    const now = Date.now();
    // The words that came with a gift have their time first.
    since = isWorthReturning(state) && !isGiving() ? (since ?? now) : undefined;
    if (since === undefined || now - since < AFTER_MS || busy() || !isQuiet()) return void window.setTimeout(look, LOOK_MS);
    notice.say(wayBack(placeHere()), []);
    window.setTimeout(() => {
      if (notice.busy) return keep(TOLD, "yes");
      since = undefined;
      look();
    }, READ_MS);
  };
  look();
}
