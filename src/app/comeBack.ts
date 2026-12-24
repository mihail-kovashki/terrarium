import type { ItemsView } from "../render/items";
import { smooth } from "../sim/math";

/** After less time away than this, nothing has changed that anybody could see. */
const AWAY_MS = 60 * 60_000;
/** The jar stands as it was left for a moment, so that it is seen before it grows. */
const REST_S = 0.7;
const GROWS_S = 3.6;
/** A slow computer shows fewer steps on the way and takes no longer. One long wait, as for the first picture, does not swallow the show. */
const LONGEST_S = 0.5;

/**
 * The experiment "return": the jar opens as it was left, and grows to today
 * while the player looks. Only the drawing waits. Everything can be used at
 * once, and whatever the player does lets the plants catch up quickly.
 */
export function createComeBack(items: ItemsView, away: number, still: boolean) {
  let seconds = 0;
  let last: number | undefined;
  let on = away >= AWAY_MS && !still;
  const stop = () => {
    if (!on) return;
    on = false;
    items.comeBack();
  };
  if (on) {
    items.comeBack(0);
    for (const type of ["pointerdown", "keydown", "wheel"]) window.addEventListener(type, stop, { capture: true, passive: true, once: true });
  }
  return {
    /** Whether plants are still on their way to today. */
    get on() {
      return on;
    },
    /** `now` is in milliseconds, as `performance.now()` counts. */
    step(now: number): void {
      if (!on) return;
      seconds += Math.min((now - (last ?? now)) / 1000, LONGEST_S);
      last = now;
      const part = (seconds - REST_S) / GROWS_S;
      if (part >= 1) stop();
      else items.comeBack(smooth(Math.max(part, 0)));
    },
  };
}
