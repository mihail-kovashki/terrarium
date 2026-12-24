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
/** Less than this part of the time it took before is worth being less sharp. */
const WORTH = 0.85;
const SHARPNESS = [2, 1.5, 1.2, 1, 0.8] as const;

/** How sharply to draw, and what to learn from how long it takes. */
export function createSharpness(density: number, small: boolean, apply: () => void) {
  const full = Math.min(density, SHARPNESS[0]);
  const levels = [full, ...SHARPNESS.filter((level) => level < full)];
  let level = 0;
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
  const judge = (typical: number) => {
    if (typical <= SLOW) {
      slow = 0;
      good += 1;
      if (level === 0 || retried || good < RECOVERED) return;
      retried = true;
      return go(level - 1);
    }
    good = 0;
    slow += 1;
    // Once it is known to be slow, the rest of the way goes quickly.
    if (slow < (level > 0 || retried ? 1 : PATIENCE[small ? "small" : "computer"])) return;
    if (level === 0) atFull = typical;
    if (level < levels.length - 1) return go(level + 1);
    if (typical < atFull * WORTH) return;
    hopeless = true;
    go(0);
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

/** Draws a little less sharply where the graphics can't keep up. */
export const createPace = (apply: () => void) =>
  createSharpness(window.devicePixelRatio, window.matchMedia("(pointer: coarse)").matches, apply);
