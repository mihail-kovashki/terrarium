import type { Glow } from "../render/portrait";
import { smooth } from "../sim/math";

/** All pictures of an evening are taken in the light of this hour. What lies between day and night is mixed from both. */
export const NIGHT_HOUR = 22;
/** The light goes in the evening and comes back in the morning between these hours, as it does in the jars. */
const FALLS = { from: 18.6, to: 20.8 };
const RISES = { from: 5.2, to: 6.8 };
/** The sun is low and warm around these hours, and for so long before and after. */
const LOW_SUN = [6.9, 18.7];
const LOW_SUN_LASTS = 1.6;

const part = (hour: number, { from, to }: typeof FALLS) => smooth(Math.min(Math.max((hour - from) / (to - from), 0), 1));

/** How dark a room is at an hour, from 0 by day to 1 at night. */
export const darkAt = (hour: number): number => (hour < 12 ? 1 - part(hour, RISES) : part(hour, FALLS));

/** How much of a low sun falls into it, from 0 to 1. */
export const lowSunAt = (hour: number): number => Math.max(...LOW_SUN.map((at) => smooth(Math.max(1 - Math.abs(hour - at) / LOW_SUN_LASTS, 0))));

/** What glows in the picture of one thing on the shelf. */
export interface Glows {
  lamps: readonly Glow[];
  flies: readonly Glow[];
}
export const NO_GLOWS: Glows = { lamps: [], flies: [] };

/** As it is kept beside a picture. Whatever can't be read glows nowhere. */
export function readGlows(text: string | null): Glows {
  try {
    const { lamps, flies } = JSON.parse(text ?? "") as Glows;
    return Array.isArray(lamps) && Array.isArray(flies) ? { lamps, flies } : NO_GLOWS;
  } catch {
    return NO_GLOWS;
  }
}

/** More would only be work for the browser. */
const MOST_FLIES = 5;

/**
 * The light that lamps throw on the wall behind and around them, and fireflies that come and go.
 * They are soft spots that the browser lays over the pictures, so they cost next to nothing.
 */
export function createGlows({ lamps, flies }: Glows, seed: number): { behind: HTMLElement[]; before: HTMLElement[] } {
  const spot = (kind: string, { x, y }: Glow) => {
    const element = document.createElement("i");
    element.className = kind;
    element.style.left = `${x * 100}%`;
    element.style.top = `${y * 100}%`;
    return element;
  };
  const shining = (kind: string, from = lamps) =>
    from.map((lamp) => {
      const element = spot(kind, lamp);
      element.style.setProperty("--glow", lamp.color);
      element.style.setProperty("--strength", String(Math.min(0.45 + lamp.strength, 1)));
      return element;
    });
  const flying = flies.slice(0, MOST_FLIES).map((fly, i) => {
    const element = spot("firefly", fly);
    // Each has a time of its own, so that they never light up together.
    element.style.animationDuration = `${7 + ((seed + i * 5) % 7)}s`;
    element.style.animationDelay = `${-((seed * 3 + i * 7) % 13)}s`;
    return element;
  });
  return { behind: [...shining("pool"), ...shining("cast", lamps.map((lamp) => ({ ...lamp, y: 1 })))], before: [...shining("halo"), ...flying] };
}
