/** Slower than this for a while is not smooth, in milliseconds a frame. */
const SLOW = 24;
const FRAMES = 45;
const SHARPNESS = [2, 1.5, 1.2, 1] as const;

/**
 * Draws a little less sharply on a phone or tablet that can't keep up. A
 * computer is left alone, because there something else may be busy for a moment.
 */
export function createPace(apply: () => void) {
  const small = window.matchMedia("(pointer: coarse)").matches;
  let [level, slow, seen] = [0, 0, 0];
  return {
    /** How many pixels to draw for each one on the page. */
    sharpness: () => Math.min(window.devicePixelRatio, SHARPNESS[level]!),
    /** Called with the time since the frame before, whenever two were drawn in a row. */
    frame(milliseconds: number): void {
      if (!small || level === SHARPNESS.length - 1 || milliseconds > 250) return;
      seen += 1;
      if (milliseconds > SLOW) slow += 1;
      if (seen < FRAMES) return;
      if (slow > FRAMES * 0.6) {
        level += 1;
        apply();
      }
      [slow, seen] = [0, 0];
    },
  };
}
