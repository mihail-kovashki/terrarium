import { HABITS, type TreeKind } from "../sim/bonsai/kinds";
import { beyond, budsOn, collarOf, growLimbs, leavesFrom, passed, strippedAt, takesLast, toStrip, type Deed, type Limb } from "../sim/bonsai/tree";
import { baredAt, MOST_BARED, potOf, type PotName } from "../sim/bonsai/pots";
import { DAY_MS } from "../sim/growth";
import type { SeasonName } from "../sim/season";
import type { Bonsai } from "../sim/bonsai/keep";
import type { Spot } from "./treeView";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

function agesWords(days: number): string {
  if (days < 1.5) return "A day";
  if (days < 14) return count(Math.round(days), "day");
  if (days < 100) return count(Math.round(days / 7), "week");
  return count(Math.round(days / 30), "month");
}

export const LAST = "This is the last of its green, and it can't make more without any. The shears leave it";
/** What would go with a cut here: how long it took to grow, and what it carries. */
export function whatGoes(limbs: readonly Limb[], { limb, from }: Spot, now: number, tree: TreeKind = "elm"): string {
  if (toStrip(limbs, limb, from)) return "Dead wood. Take off its bark, and it turns silver and stays";
  if (strippedAt(limbs[limb]!, from) !== undefined) return "Silver wood. Cut here to make it shorter";
  if (takesLast(limbs, limb, from, tree)) return LAST;
  const twigs = beyond(limbs, limb, from).size;
  const grown = `${agesWords((now - passed(limbs[limb]!, from)) / DAY_MS)} of growth`;
  const flowers = HABITS[tree].flowers ? budsBeyond(limbs, { limb, from }, now) : 0;
  const carries = [...(twigs > 0 ? [count(twigs, "twig")] : []), ...(flowers > 0 ? [count(flowers, "flower bud")] : [])].join(" and ");
  const what = carries ? `${grown}, with ${carries}` : grown;
  const { order, length, name } = limbs[limb]!;
  return order === 1 && length > 0.1 && from < collarOf(limbs[limb]!) && BRANCH.test(name) ? `The whole branch, for good: ${what[0]!.toLowerCase()}${what.slice(1)}` : HABITS[tree].wakens ? what : what + leavesDead(limbs, { limb, from });
}

/** How many flower buds are on what a cut would take. */
function budsBeyond(limbs: readonly Limb[], { limb, from }: Spot, now: number): number {
  let all = budsOn(limbs[limb]!, now).filter(({ s }) => s >= from).length;
  for (const i of beyond(limbs, limb, from)) all += budsOn(limbs[i]!, now).length;
  return all;
}

/** What will be dead of this branch or trunk up to where it is cut, on a tree whose bare wood never wakes. */
function leavesDead(limbs: readonly Limb[], { limb, from }: Spot): string {
  const one = limbs[limb]!;
  if (one.order > 1 || from < collarOf(one) || from > leavesFrom(one)) return "";
  const green = Math.max(...limbs.map(({ parent, foot, dead }) => (parent === limb && foot < from && !dead ? foot : -1)));
  return green < 0 ? ". What is left will be dead wood, for good" : from - green > 0.045 ? ". The end of it will be dead wood, for good" : "";
}

/** A trunk is called "0", or "0~1a" after it was cut and grew on. */
export const TRUNK = /^0(?:~\d+a)*$/;
export const BRANCH = /^0(?:~\d+a)*(?:\/r?\d+|~\d+[b-d]|!\d+)(?:~\d+[a-d])*$/;
/** The last thing that was done, in a few words. All of one stroke counts. */
export function deedWords(deeds: readonly Deed[]): string {
  const last = deeds.findLast((deed) => deed.do !== "sprout");
  if (!last) return "";
  if (last.do === "pot") return potOf(deeds.slice(0, deeds.lastIndexOf(last))) === last.pot ? "Fresh soil" : `Into ${POTS[last.pot].into}`;
  if (last.do === "strip") return TRUNK.test(last.limb) ? "The top stripped" : "Dead wood stripped";
  if (last.do === "wire") return BRANCH.test(last.limb) ? "A branch bent" : "A twig bent";
  const many = deeds.filter(({ at, do: what }) => at === last.at && what === "cut").length;
  if (many > 1) return `${many} twigs clipped`;
  return TRUNK.test(last.limb) ? "The top cut" : BRANCH.test(last.limb) ? "A branch cut" : "A twig cut";
}

/** The pots, and what growers often put into them. None of them is wrong for any tree. */
export const POTS: Record<PotName, { label: string; more: string; into: string }> = {
  blue: { label: "Blue glaze", more: "As every tree comes", into: "a blue pot" },
  clay: { label: "Bare clay", more: "Often for pines", into: "a clay pot" },
  oval: { label: "White oval", more: "Often for flowers", into: "a white oval" },
  square: { label: "Deep green", more: "For a tall tree", into: "a deep pot" },
  round: { label: "Dark round", more: "For a light, airy tree", into: "a round pot" },
};
/** What to say after a repotting. The pot is only for the eye, and the fresh soil is for the roots. */
export function pottedWords(deeds: readonly Deed[]): string {
  const [last, bared] = [deeds.at(-1), baredAt(deeds)];
  if (last?.at === bared.at(-1)) return bared.length === 1 ? "Fresh soil. The first roots show at the foot of the trunk, and thicken in about five weeks" : "Fresh soil. More of the roots shows now, and they thicken in about five weeks";
  return bared.length === MOST_BARED ? "Fresh soil. The roots already show as much as they can" : "A new home. The roots had fresh soil a short while ago, so they need nothing now";
}

/** What to expect from a cut on a tree that has seasons. */
const AFTER_IN: Record<SeasonName, string> = {
  spring: "New shoots come from a cut within a day or two",
  summer: "Short shoots with small leaves will come, within a day or two",
  autumn: "It is getting ready to sleep, so new shoots come in about a week",
  winter: "What is left has all its strength, so strong shoots will come",
};

/** The same on a cherry. What one wants of it is a cut or two ahead. */
const AFTER_ON_CHERRY: Record<SeasonName, string> = {
  spring: "New shoots come within a day or two, and set flower buds in about five weeks",
  summer: "Short shoots will come, and in about five weeks they are full of flower buds",
  autumn: "New shoots come in about a week, with fewer flowers than after summer",
  winter: "Strong shoots will come, with hardly a flower. Clip those in summer, and they flower too",
};
/** The same on a pine, where it still has needles. */
const AFTER_ON_PINE: Record<SeasonName, string> = {
  spring: "New shoots come within a day or two, and the pad gets denser",
  summer: "Short shoots with short needles will come, within a few days",
  autumn: "It is getting ready to sleep, so new shoots come in about ten days",
  winter: "It rests now, so new shoots come in about two weeks",
};
const DEAD = "Nothing green is left at that end, so it stays as dead wood. Point at it to take off its bark";
const STRIPPED = "The bark is off. In a few weeks the sun turns the wood silver, and it stays that way";

/** What to say after a cut, on a tree that has seasons. */
export function afterWords({ seed, kind, deeds }: Pick<Bonsai, "seed" | "kind" | "deeds">, season: SeasonName): string {
  if (HABITS[kind].flowers) return AFTER_ON_CHERRY[season];
  if (HABITS[kind].wakens) return AFTER_IN[season];
  const last = deeds.at(-1);
  if (last?.do === "strip") return STRIPPED;
  if (last?.do !== "cut") return AFTER_ON_PINE[season];
  const limb = growLimbs(seed, deeds, last.at, last.limb, kind).find(({ name }) => name === last.limb);
  if (limb?.dead) return strippedAt(limb, limb.length) === undefined ? DEAD : "The silver wood is shorter now";
  return limb && limb.length < collarOf(limb) ? "All of it is gone, and the bark will close over the cut" : AFTER_ON_PINE[season];
}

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
