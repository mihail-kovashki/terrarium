/** A repeatable stream of numbers from 0 up to 1. The same seed always gives the same stream. */
export type Random = () => number;

export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new seed for one part of something, so that its parts do not share a stream. */
export function deriveSeed(seed: number, part: number): number {
  let h = Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ part, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
