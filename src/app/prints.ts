import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";
import { foundDoor, isWaiting, tookTurn, type Door } from "./doors";
import { isQuiet } from "./quiet";

/** After less time away, this is still the same visit. */
const AWAY_MS = 60 * 60_000;
/** What came up in the night has been told by then, and a name offered. */
const FIRST_LOOK_MS = 10_000;
const LOOK_MS = 2_000;
/** It is taken off the table after this long. */
const LIES_MS = 30_000;
/** With fewer things, a jar is hardly begun, and nobody would want a picture of it. */
const THINGS = 6;

interface Visit {
  /** How long the player was away, in milliseconds. */
  away: number;
  /** How old the jar is, in milliseconds. */
  age: number;
  things: number;
  /** Whether the jar knows how it looked in the beginning, and that wasn't worked out later. */
  remembers: boolean;
  /** Whether this one is still waiting to be found. */
  waiting(door: Door): boolean;
}

/** What lies beside the jar on this visit: how it could be photographed now, or how it looked on its first day. */
export function printFor({ away, age, things, remembers, waiting }: Visit): "picture" | "first day" | undefined {
  if (away < AWAY_MS || things < THINGS) return undefined;
  if (age >= 7 * DAY_MS && remembers && waiting("first day")) return "first day";
  return age >= DAY_MS && waiting("picture") ? "picture" : undefined;
}

/** One small picture, and where it leads. */
export interface Print {
  /** Written on its paper. */
  caption: string;
  title: string;
  picture(): Promise<HTMLCanvasElement | undefined> | HTMLCanvasElement;
  press(): void;
}

interface Options {
  state: JarState;
  away: number;
  /** Whether the jar is still showing something, or the player is in the middle of something. */
  waits(): boolean;
  picture: Print;
  firstDay: Print | undefined;
}

/**
 * On one of the first returns, a small picture of the jar lies beside it. It is
 * what the player would get, and pressing it leads to where it is made. It comes
 * once, and goes away by itself.
 */
export function layPrint({ state, away, waits, picture, firstDay }: Options): void {
  const wanted = () => printFor({ away, age: state.age, things: state.items.length, remembers: firstDay !== undefined && state.pages[0]?.guessed === false, waiting: isWaiting });
  /** The first day looks the same however long it has to wait. */
  let old: HTMLCanvasElement | undefined;
  const lay = async (door: "picture" | "first day") => {
    const { caption, title, picture: make, press } = door === "picture" ? picture : firstDay!;
    const made = door === "picture" ? await make() : (old ??= await make());
    if (!made) return;
    // Drawing takes a moment, and the player may have begun something.
    if (!isStill()) return void window.setTimeout(look, LOOK_MS);
    foundDoor(door);
    tookTurn();
    const print = document.createElement("div");
    print.id = "print";
    const button = document.createElement("button");
    button.type = "button";
    button.title = title;
    const words = document.createElement("span");
    words.textContent = caption;
    made.setAttribute("aria-hidden", "true");
    button.append(made, words);
    const away = document.createElement("button");
    away.type = "button";
    away.className = "away";
    away.textContent = "×";
    away.setAttribute("aria-label", "Put the picture away");
    print.append(button, away);
    const menu = document.querySelector<HTMLDetailsElement>(".jar")!;
    const clear = () => {
      window.clearTimeout(timer);
      menu.removeEventListener("toggle", clear);
      print.remove();
    };
    const timer = window.setTimeout(clear, LIES_MS);
    menu.addEventListener("toggle", clear);
    away.addEventListener("click", clear);
    button.addEventListener("click", () => {
      clear();
      press();
    });
    menu.after(print);
  };

  const isStill = () => !waits() && isQuiet();
  let before = false;
  const look = () => {
    // The name may have been offered meanwhile, or the player has found it on their own.
    const door = wanted();
    if (!door) return;
    if (before && isStill()) return void lay(door);
    before = isStill();
    window.setTimeout(look, LOOK_MS);
  };
  // The jar has only then caught up with the time away, so nothing is decided before.
  if (away >= AWAY_MS) window.setTimeout(look, FIRST_LOOK_MS);
}
