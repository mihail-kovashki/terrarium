export const clamp = (value: number, low = 0, high = 1): number => Math.min(Math.max(value, low), high);
export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;
/** Starts and ends gently, for a `t` from 0 to 1. */
export const smooth = (t: number): number => t * t * (3 - 2 * t);
/** The same, and flat outside of 0 to 1. */
export const climb = (t: number): number => smooth(clamp(t));
/** 0 before `from`, 1 after `to`, and a smooth climb between. */
export const ease = (from: number, to: number, value: number): number => climb((value - from) / (to - from));
