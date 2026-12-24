import { keep, readKept, readKeptJson } from "./kept";

/** Slower than this for a while is not smooth, in milliseconds a frame. */
const SLOW = 24;
/** Frames further apart than this had a pause between them, and say nothing about the drawing. */
const PAUSE = 1000;
/** Drawing is judged by at least so many frames, over at least so many milliseconds. */
const LEAST = { frames: 12, milliseconds: 1000 } as const;
/** How many judgements in a row it takes. Something else may keep a computer busy for a moment, so there it takes longer. */
const PATIENCE = { small: 1, computer: 3 } as const;
/** How many good judgements it takes to try once more whether it could be sharper. */
const RECOVERED = 40;
/** The same for what is only known from the last visit. That may have been a slow day, or another jar. */
const DOUBTED = 5;
/** Less than this part of the time it took before is worth being less sharp. */
const WORTH = 0.85;
const SHARPNESS = [2, 1.5, 1.2, 1, 0.8] as const;

/** What is left for the next visit: how sharply this computer could draw, on a screen of this density. */
export interface Found {
  density: number;
  sharpness: number;
}
interface Memory {
  read(): Partial<Found> | undefined;
  /** Nothing means that it draws as sharply as can be. */
  keep(found: Found | undefined): void;
}
const FORGETFUL: Memory = { read: () => undefined, keep: () => {} };

/** How sharply to draw, and what to learn from how long it takes. It begins with what the last visit found. */
export function createSharpness(density: number, small: boolean, apply: () => void, memory = FORGETFUL) {
  const full = Math.min(density, SHARPNESS[0]);
  const levels = [full, ...SHARPNESS.filter((level) => level < full)];
  const last = levels.length - 1;
  const before = memory.read();
  let level = before?.density === density ? Math.max(levels.indexOf(before.sharpness as number), 0) : 0;
  let kept = level;
  /** Whether it goes by the last visit, and has not yet seen for itself how far it has to go. */
  let doubted = level > 0;
  /** Whether it is trying something sharper that it can't be sure of. */
  let trying = false;
  /** How long a frame took at the last step, while it looks whether that is any quicker than the first. */
  let atLast: number | undefined;
  let times: number[] = [];
  let spent = 0;
  let [slow, good] = [0, 0];
  /** How long a frame took when it was last drawn as sharply as can be. */
  let atFull = 0;
  let retried = false;
  /** Being less sharp did not help, so something else is slow. A computer saving its battery may only draw 30 times a second. */
  let hopeless = false;

  const go = (next: number) => {
    level = next;
    [slow, good] = [0, 0];
    apply();
  };
  const remember = () => {
    if (kept === level) return;
    kept = level;
    memory.keep(level > 0 ? { density, sharpness: levels[level]! } : undefined);
  };
  const giveUp = () => {
    hopeless = true;
    if (level > 0) go(0);
    remember();
  };
  const judge = (typical: number) => {
    if (atLast !== undefined) {
      const helps = atLast < typical * WORTH;
      atLast = undefined;
      doubted = false;
      atFull = typical;
      return helps ? go(last) : giveUp();
    }
    if (typical <= SLOW) {
      slow = 0;
      good += 1;
      trying = false;
      remember();
      if (level === 0) doubted = false;
      if (level === 0 || retried || good < (doubted ? DOUBTED : RECOVERED)) return;
      // From the last visit it may be several steps, so that goes on until one is too much.
      retried = !doubted;
      trying = true;
      return go(level - 1);
    }
    good = 0;
    slow += 1;
    // Once it is known to be slow, the rest of the way goes quickly.
    if (slow < (level > 0 || retried || trying ? 1 : PATIENCE[small ? "small" : "computer"])) return;
    if (trying) [trying, retried] = [false, true];
    if (level === 0) atFull = typical;
    if (level < last) {
      go(level + 1);
      return remember();
    }
    if (doubted) {
      // A second at full sharpness says whether the drawing is to blame today.
      atLast = typical;
      return go(0);
    }
    if (typical >= atFull * WORTH) giveUp();
  };

  return {
    /** How many pixels to draw for each one on the page. */
    sharpness: () => levels[level]!,
    /** Called with the time since the frame before, for frames that were both wanted as soon as possible. */
    frame(milliseconds: number): void {
      if (hopeless || milliseconds > PAUSE) return;
      times.push(milliseconds);
      spent += milliseconds;
      if (times.length < LEAST.frames || spent < LEAST.milliseconds) return;
      const typical = times.sort((a, b) => a - b)[times.length >> 1]!;
      [times, spent] = [[], 0];
      judge(typical);
    },
  };
}

const KEPT = "terrarium.sharpness";

/** Draws a little less sharply where the graphics can't keep up. */
export const createPace = (apply: () => void) =>
  createSharpness(window.devicePixelRatio, window.matchMedia("(pointer: coarse)").matches, apply, {
    read: () => readKeptJson(KEPT) as Partial<Found> | undefined,
    keep: (found) => void ((found || readKept(KEPT)) && keep(KEPT, found ? JSON.stringify(found) : "")),
  });
