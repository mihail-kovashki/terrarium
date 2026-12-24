/**
 * Whether the plain address opens the whole game: every experiment that is not
 * `apart`, and no word about trying. This line waits for the owner's yes.
 */
export const WHOLE_GAME = false;

/** Which version this is, for whoever tells us that something broke. `vite.config.js` reads it from git. */
export const VERSION = import.meta.env.VITE_VERSION as string;

/** `?game=whole` and `?game=before` show either of them, whatever the plain address opens. The jars are the same. */
export function isWhole(search: string, plain = WHOLE_GAME): boolean {
  const asked = new URLSearchParams(search).get("game");
  return asked === "whole" || (asked !== "before" && plain);
}
