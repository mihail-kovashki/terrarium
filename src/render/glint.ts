import type { Vector3 } from "three";
import { createGlow } from "./glow";

/** The first time, somebody has only just stopped. After that it comes back now and then, while the jar is still awake. */
const AFTER_MS = 7_000;
const AGAIN_MS = 16_000;
/** So long the light rests on it, and so bright. */
const LASTS_S = 5;
const BRIGHT = 1;
/** Quick enough for something that fades. */
const FRAME_MS = 30;

/**
 * A little sun that rests for a moment on what is about to happen, when the
 * player has stopped doing things or reaches for the edge of the page. It says
 * nothing. Whoever looks there finds the bud.
 */
export function createGlint() {
  const { points, positions, glows } = createGlow(1, { halo: [1, 0.86, 0.56], heart: [0, 0, 0], size: 0.75, nearer: 0.35, overGround: true });
  points.visible = false;
  /** Seconds since the light came, or undefined while there is none. */
  let lit: number | undefined;
  let last = -Infinity;
  let leaves = false;
  document.documentElement.addEventListener("mouseleave", () => (leaves = true));
  document.documentElement.addEventListener("mouseenter", () => (leaves = false));
  return {
    points,
    /** Moves on, with the place it may rest on. Returns after how many milliseconds a new picture is needed, or undefined. */
    step(now: number, seconds: number, quiet: number, awake: number, at: Vector3 | undefined): number | undefined {
      if (lit === undefined) {
        const due = leaves ? now - last > AGAIN_MS / 2 : quiet > AFTER_MS && now - last > AGAIN_MS;
        if (!at || awake <= 0 || !due) return undefined;
        lit = 0;
      }
      lit += seconds;
      const over = lit >= LASTS_S || !at;
      points.visible = !over;
      if (at && !over) {
        positions.setXYZ(0, at.x, at.y + 0.05, at.z);
        glows.setX(0, BRIGHT * Math.sin((Math.PI * lit) / LASTS_S) ** 2);
        positions.needsUpdate = glows.needsUpdate = true;
        return FRAME_MS;
      }
      lit = undefined;
      last = now;
      return 0;
    },
  };
}
