/** What the player does may change the picture, so it is drawn at every moment for this long afterwards, in milliseconds. */
const AFTER_INPUT_MS = 300;

/** What the hand did last, and whether that can be seen. */
export interface Hand {
  /** Called with everything the player does. */
  did(what: Pick<Event, "type"> & Partial<Pick<PointerEvent, "buttons">>, now: number): void;
  /** Milliseconds since anything at all, which keeps leaves, snow and fish going. */
  quiet(now: number): number;
  /** Whether every moment needs its own picture, because something may be following the hand. */
  acting(now: number): boolean;
}

/**
 * A pointer that only passes over the jar changes nothing. With a button down, or while something is in the hand,
 * every movement does, and what follows the hand must never lag behind it. `holding` says whether something is.
 */
export function createHand(holding: () => boolean, now: number): Hand {
  let [touched, acted] = [now, now];
  return {
    did({ type, buttons = 0 }, now) {
      touched = now;
      if (type !== "pointermove" || buttons > 0 || holding()) acted = now;
    },
    quiet: (now) => now - touched,
    acting: (now) => now - acted <= AFTER_INPUT_MS,
  };
}
