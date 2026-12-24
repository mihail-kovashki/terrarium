import { beyond, collarOf, passed, type Deed, type Limb } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
import type { SeasonName } from "../sim/season";
import type { Spot } from "./treeView";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function agesWords(days: number): string {
  if (days < 1.5) return "A day";
  if (days < 14) return count(Math.round(days), "day");
  if (days < 100) return count(Math.round(days / 7), "week");
  return count(Math.round(days / 30), "month");
}

/** What would go with a cut here: how long it took to grow, and what it carries. */
export function whatGoes(limbs: readonly Limb[], { limb, from }: Spot, now: number): string {
  const twigs = beyond(limbs, limb, from).size;
  const grown = `${agesWords((now - passed(limbs[limb]!, from)) / DAY_MS)} of growth`;
  const what = twigs === 0 ? grown : `${grown}, with ${count(twigs, "twig")}`;
  const { order, length, name } = limbs[limb]!;
  return order === 1 && length > 0.1 && from < collarOf(limbs[limb]!) && BRANCH.test(name) ? `The whole branch, for good: ${what[0]!.toLowerCase()}${what.slice(1)}` : what;
}

/** A trunk is called "0", or "0~1a" after it was cut and grew on. */
export const TRUNK = /^0(?:~\d+a)*$/;
export const BRANCH = /^0(?:~\d+a)*(?:\/r?\d+|~\d+[b-d]|!\d+)(?:~\d+[a-d])*$/;
/** The last thing that was done, in a few words. All of one stroke counts. */
export function deedWords(deeds: readonly Deed[]): string {
  const last = deeds.findLast((deed) => deed.do !== "sprout");
  if (!last) return "";
  if (last.do === "wire") return BRANCH.test(last.limb) ? "A branch bent" : "A twig bent";
  const many = deeds.filter(({ at, do: what }) => at === last.at && what === "cut").length;
  if (many > 1) return `${many} twigs clipped`;
  return TRUNK.test(last.limb) ? "The top cut" : BRANCH.test(last.limb) ? "A branch cut" : "A twig cut";
}

/** What to expect from a cut on a tree that has seasons. */
export const AFTER_IN: Record<SeasonName, string> = {
  spring: "New shoots come from a cut within a day or two",
  summer: "Short shoots with small leaves will come, within a day or two",
  autumn: "It is getting ready to sleep, so new shoots come in about a week",
  winter: "What is left has all its strength, so strong shoots will come",
};

/** When so much went that bare wood will wake. */
export const WAKING = "Hardly a leaf is left there, so new shoots will come from the bare wood itself, within a week or two";

/** What the first tree asks for, one after the other. */
const ASKS = [
  (how: string) => `Somebody shaped this tree, then left it alone, and its top ran wild. ${how} there to cut it off`,
  () => "Undo puts it back, so nothing can go wrong. Now a branch hides the trunk. Take that off too",
  () => "There is the trunk. One more branch hides it",
];
export const askWords = (place: number, finger: boolean): string => ASKS[place]!(finger ? "Tap twice" : "Click");
export const ASKED = "That is all of it: take a little away, then wait. New shoots come from a cut within a day or two";
