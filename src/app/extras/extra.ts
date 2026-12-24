/** One turn of the drawing loop, as everything that moves by itself sees it. */
export interface Frame {
  /** In milliseconds, as `performance.now()` counts. */
  now: number;
  /** Since the turn before, and never more than a tenth of a second. */
  seconds: number;
  /** A clock for what drifts, in seconds. It slows down and stands still when the jar comes to rest. */
  drift: number;
  /** From 1 while somebody is there down to 0 once the jar has come to rest. */
  awake: number;
  /** Milliseconds since the player last did something. */
  quiet: number;
  /** Whether the player is moving or shaping something right now. */
  busy: boolean;
  /** Whether the jar's life is being shown from its first day. */
  watching: boolean;
}

/** No picture is needed because of this one. */
export const RESTS = Infinity;
/** A picture is needed now. */
export const NOW = 0;

/**
 * Something that lives in the jar beside what the player placed, such as an
 * experiment. `main.ts` keeps a list of them. Taking one out is taking it off
 * that list.
 */
export interface Extra {
  /** Moves on. Returns after how many milliseconds without a new picture one is needed: `NOW`, `RESTS`, or between. */
  step?(frame: Frame): number;
  /** Called just before a picture is drawn, with the seconds since the last one. */
  draw?(frame: Frame, since: number): void;
}
