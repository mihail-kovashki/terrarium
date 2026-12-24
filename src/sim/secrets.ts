/**
 * When the small secrets of some landscapes happen. SPOILERS: docs/SECRETS.md
 * has the whole list and the reasons. They follow from the hour, the date or the
 * jar's age, so nothing is saved, and the game never speaks of them.
 */
import { DAY_MS } from "./growth";
import { climb } from "./math";

const MINUTE_MS = 60_000;

/** Whether an hour lies between two others, through midnight if need be. */
const isBetween = (hour: number, from: number, to: number): boolean => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

/** What is in the deep hole comes up this often on the clock, and stays this long. */
const COMES_UP = { every: 14 * MINUTE_MS, lasts: 48_000, from: 21.5, to: 4.5 };

/**
 * How near the top it is, from 0 to 1, and how far round its circle, from 0 to 1.
 * `next` is in how many milliseconds something changes. `now` is the clock, so
 * that whoever waits sees it come again.
 */
export function deepVisitor(now: number, hour: number): { near: number; round: number; next: number } {
  const since = now % COMES_UP.every;
  const part = since / COMES_UP.lasts;
  if (!isBetween(hour, COMES_UP.from, COMES_UP.to) || part >= 1) return { near: 0, round: 0, next: COMES_UP.every - since };
  return { near: climb(part / 0.3) * climb((1 - part) / 0.3), round: part, next: 0 };
}

/** Far lights flash in a rhythm of their own, by which a sailor knows them. This one flashes twice in so many seconds. */
const FLASHES = { every: 9000, at: [0, 1700], lasts: 700, from: 20, to: 5.5 };

/** How bright the far light is, from 0 to 1. */
export function farLight(now: number, hour: number): number {
  if (!isBetween(hour, FLASHES.from, FLASHES.to)) return 0;
  const since = now % FLASHES.every;
  return Math.max(...FLASHES.at.map((at) => {
    const part = (since - at) / FLASHES.lasts;
    return part <= 0 || part >= 1 ? 0 : climb(part / 0.3) * climb((1 - part) / 0.7);
  }));
}

/** After this long the gap in the ring begins to close, and it takes so long. */
const CLOSES = { after: 7 * DAY_MS, takes: 2 * DAY_MS };

/** How far what closes the ring has grown, from 0 to 1. */
export const ringClosed = (age: number): number => Math.min(Math.max((age - CLOSES.after) / CLOSES.takes, 0), 1);

/** One new moon, and how long it is until the next. */
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const MOON_MS = 29.530588853 * DAY_MS;

/** How many days ago the moon was full. Below 0 before it. */
export function sinceFullMoon(now: number): number {
  const part = ((((now - NEW_MOON) / MOON_MS) % 1) + 1) % 1;
  return ((part - 0.5) * MOON_MS) / DAY_MS;
}

/** Corals wait for the nights after the full moon, and for the dark. */
const SPAWNS = { from: 20.5, to: 23.5, nights: [-0.8, 3.2] } as const;

/** How many of the corals' eggs are on their way up, from 0 to 1. */
export function spawning(now: number, hour: number): number {
  const since = sinceFullMoon(now);
  if (since < SPAWNS.nights[0] || since > SPAWNS.nights[1] || !isBetween(hour, SPAWNS.from, SPAWNS.to)) return 0;
  return climb((hour - SPAWNS.from) / 0.4) * climb((SPAWNS.to - hour) / 0.4);
}
