import { isPlant, type Item } from "./items";
import { isBare, remember } from "./pages";
import type { JarState } from "./state";

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MATURE_MS = 14 * DAY_MS;
export const YEAR_MS = 365 * DAY_MS;

/**
 * How grown a plant is, from 0 when planted to 1 when mature. Growth is
 * quickest at the start, so that the first day away already shows.
 */
export function growthAt(ageMs: number): number {
  const t = Math.min(Math.max(ageMs / MATURE_MS, 0), 1);
  return 1 - (1 - t) ** 2.5;
}

/** Set by the experiment `year`. Until then, a plant stays as it is at two weeks. */
let ageing = false;

/** Lets mature plants go on ageing. */
export function letAge(on: boolean): void {
  ageing = on;
}

/**
 * How far along a plant is: from 0 to 1 as it grows up, and on to 2 as it grows
 * old over the rest of its first year, the first months showing most. After that it stays as it is.
 */
export function stageAt(ageMs: number): number {
  if (!ageing || ageMs <= MATURE_MS) return growthAt(ageMs);
  const t = Math.min((ageMs - MATURE_MS) / (YEAR_MS - MATURE_MS), 1);
  return 2 - (1 - t) ** 3.4;
}

/** How old a mature plant has become, from 0 at two weeks to 1 after a year. */
export const elderAt = (ageMs: number): number => Math.max(stageAt(ageMs) - 1, 0);

/** The age at which a plant is this grown. */
export function ageAt(growth: number): number {
  return MATURE_MS * (1 - (1 - Math.min(Math.max(growth, 0), 1)) ** (1 / 2.5));
}

/**
 * The age on the way from one to another at which a plant has changed by this
 * part of the whole. Growth slows down with age, so the time in between passes
 * more and more quickly, and all of the way shows the same amount of growing.
 */
export function ageBetween(from: number, to: number, part: number, stage: (age: number) => number = stageAt): number {
  if (part <= 0) return from;
  if (part >= 1) return to;
  const wanted = stage(from) + (stage(to) - stage(from)) * part;
  let [low, high] = [from, to];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (stage(middle) < wanted) low = middle;
    else high = middle;
  }
  return high;
}

/** The age a plant looks, which trimming holds back. */
export const looksAge = ({ age, trim }: Pick<Item, "age" | "trim">): number =>
  trim === null ? age : Math.min(age, trim);

/**
 * Trims a plant by a share of its full growth, or lets it grow back when that
 * is negative. Once it is back to its real age it is no longer trimmed.
 */
export function trimPlant(item: Item, amount: number): void {
  const wanted = growthAt(looksAge(item)) - amount;
  item.trim = wanted >= growthAt(item.age) ? null : Math.round(ageAt(wanted));
}

/** Lets every plant grow, and the jar with them. Ages are all that changes, and what the jar remembers. */
export function grow(state: JarState, ms: number): void {
  remember(state, ms);
  // A jar is as old as what was first put into it. Until then it only stands there.
  if (!isBare(state) || state.finds.length > 0) state.age += ms;
  for (const item of state.items) if (isPlant(item.kind)) item.age += ms;
}

/**
 * Brings the jar up to the present, however long it has been. A clock that has
 * moved backwards adds nothing, and growth carries on from the new time.
 */
export function catchUp(state: JarState, now: number): void {
  grow(state, Math.max(now - state.lastSeen, 0));
  state.lastSeen = now;
}
