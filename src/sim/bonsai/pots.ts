import { DAY_MS } from "../growth";
import { ease, lerp } from "../math";
import type { Deed, Repot } from "./tree";

/** The first is the one that every tree comes in. */
export const POT_NAMES = ["blue", "clay", "oval", "square", "round"] as const;
export type PotName = (typeof POT_NAMES)[number];

/** Roots only gain from fresh soil when the last one that helped them is this long ago. Trying out pots changes nothing for them. */
const APART = 30 * DAY_MS;
/** So many times. After that, they show as much as they can. */
export const MOST_BARED = 3;
/** They thicken in the light for this long. */
export const ROOTS_TAKE = 35 * DAY_MS;
/** This much of what a repotting does for them shows at once, because some soil is gone. */
const AT_ONCE = 0.3;
/** Whoever takes another pot within this time has only changed their mind. */
const SAME_VISIT = DAY_MS;

const isRepot = (deed: Deed): deed is Repot => deed.do === "pot";

/** The pot that a tree stands in at some age. */
export const potOf = (deeds: readonly Deed[], now = Infinity): PotName => deeds.findLast((deed): deed is Repot => isRepot(deed) && deed.at <= now)?.pot ?? POT_NAMES[0];

/** The ages at which a repotting bared more of the roots. */
export function baredAt(deeds: readonly Deed[]): number[] {
  const all: number[] = [];
  for (const { at } of deeds.filter(isRepot)) if (all.length < MOST_BARED && at - (all.at(-1) ?? -Infinity) >= APART) all.push(at);
  return all;
}

/** How much of the roots shows, from 0 on a tree that was never repotted to 1. */
export const rootsShown = (deeds: readonly Deed[], now: number): number =>
  baredAt(deeds).reduce((sum, at) => sum + (at > now ? 0 : lerp(AT_ONCE, 1, ease(0, ROOTS_TAKE, now - at))), 0) / MOST_BARED;

/** Puts the tree in a pot, which may be the one that it stands in. Of several on one visit only the last one counts. */
export function repotted(deeds: readonly Deed[], pot: PotName, at: number): Deed[] {
  const last = deeds.at(-1);
  const kept = last && isRepot(last) && at - last.at < SAME_VISIT ? deeds.slice(0, -1) : deeds;
  return [...kept, { do: "pot", at, pot }];
}
