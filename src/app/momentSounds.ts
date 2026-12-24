import type { createSounds } from "./sound";

/** How it comes and goes, in seconds, and how loud it gets. */
const NIGHTS = { rise: 1.6, fall: 1.6, level: 0.14 };
/** The recording is cut to the slide of the cloth, so it needs no help to come and go. */
const CLOTH = { seconds: 3.4, rise: 0.05, fall: 0.8, level: 0.28 };
/** A moment that was interrupted is over this quickly, in seconds. */
const CUT_OFF = 0.4;

/**
 * The few moments that have a sound of their own. Each must be good without it
 * as well: browsers keep a page silent until the player has touched it.
 */
export function createMomentSounds(sounds: ReturnType<typeof createSounds>) {
  return {
    /** The nights that were missed are about to pass, so what they sound like is fetched. */
    nightsAhead: () => sounds.fetch("night"),
    /** Crickets for as long as the nights pass. They swell once and not with every night, and are gone when something is said. Gives what ends them early. */
    nightsPass(seconds: number): () => void {
      return sounds.play("night", { ...NIGHTS, seconds }, CUT_OFF);
    },
    /** A gift lies on the table. */
    clothAhead: () => sounds.fetch("cloth"),
    /** Its cloth opens and slides down the jar. */
    clothOpens: () => void sounds.play("cloth", CLOTH, CUT_OFF),
  };
}
export type MomentSounds = ReturnType<typeof createMomentSounds>;
