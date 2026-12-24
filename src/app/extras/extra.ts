import type { Daylight } from "../../render/daylight";
import type { Soil } from "../../sim/soil";
import type { Cover } from "../covers";
import type { Mister } from "../mister";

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
 * experiment. An experiment's file in `tries` makes it. A few older ones are
 * still made in `main.ts`.
 */
export interface Extra {
  /** Moves on. Returns after how many milliseconds without a new picture one is needed: `NOW`, `RESTS`, or between. */
  step?(frame: Frame): number;
  /** Called just before a picture is drawn, with the seconds since the last one. */
  draw?(frame: Frame, since: number): void;
  /** The ground or the water has changed, and hides other parts of the glass. */
  ground?(soil: Soil, water: number | undefined): void;
  /** The light has changed, with the landscape, the season or the hour. Not called while a film shows other hours. */
  lit?(): void;
  /** Changes the light of the hour before it is shown. Not asked where no hour is followed, or while a film shows others. */
  shine?(day: Daylight): Daylight;
  /** Goes back to how the jar is by itself at once, before a picture is taken. */
  putAway?(): void;
  /** What it lays over the whole jar. Nothing of the jar is drawn while that is open. */
  cover?: Cover;
  /** Whether it changes for a moment how the jar looks. The little picture of the jar is only taken again afterwards. */
  passing?(): boolean;
  /** How the jar looked on its first day, and the way to that page. */
  firstDay?: { picture(): Promise<HTMLCanvasElement | undefined>; open(): void };
  /** A tool to spray with, for the Ground tools. */
  mister?: Mister;
}
