import type { Lately } from "../sim/draws";
import { DAY_MS } from "../sim/growth";
import { keptPerJar } from "./kept";

const misted = keptPerJar("terrarium.misted");
/** While it sprays, it is written down this often. */
const EVERY_MS = 5000;

/** What the player did to a jar of late that brings somebody. Only this browser remembers it. */
export function createLately(seed: number) {
  let last = Number(misted.read(seed)) || 0;
  return {
    /** The mister is at work. */
    mist(): void {
      const now = Date.now();
      if (Math.abs(now - last) < EVERY_MS) return;
      last = now;
      misted.keep(seed, now);
    },
    now: (): Lately => ({ misted: Date.now() - last < DAY_MS }),
  };
}
