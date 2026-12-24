import { DAY_MS } from "../sim/growth";
import type { Bonsai } from "../sim/bonsai/keep";
import { HABITS } from "../sim/bonsai/kinds";
import { baredAt, ROOTS_TAKE } from "../sim/bonsai/pots";
import { budsOn, growLimbs, radiusAt, WIRE_STAYS, type Limb } from "../sim/bonsai/tree";
import { BRANCH, TRUNK } from "./words";

/** What became of the player's work while they were away: where it shows, and a line about it. */
export interface News {
  which: ReadonlySet<number>;
  words: string;
}

/** A limb has to be this much thicker before it is worth a word. */
const THICKER = 1.06;

/** Stripped wood is as pale as it gets after this long. */
const SILVER_AFTER = 30 * DAY_MS;

/** Where a limb came from a cut, or grew on from one, and when. */
const answeredAt = ({ name, born, again }: Limb): number => (again ? again.at : /[~+!][^/]*$/.test(name) ? born : -1);

const cutWords = (shoots: number) => (shoots === 1 ? "a new shoot has come where you cut" : `${shoots} new shoots have come where you cut`);
const wokeWords = (shoots: number) => (shoots === 1 ? "a new shoot has come from bare wood" : `${shoots} new shoots have come from bare wood`);

/** The limb that gained most, among those that were there before. */
function thickened({ seed, kind, deeds }: Pick<Bonsai, "seed" | "kind" | "deeds">, limbs: readonly Limb[], from: number, to: number): number {
  const before = new Map(growLimbs(seed, deeds, from, undefined, kind).map((limb) => [limb.name, limb]));
  let [most, which] = [THICKER, -1];
  limbs.forEach((limb, i) => {
    const old = before.get(limb.name);
    // Twigs are too thin to see it, and young shoots have more to tell than that.
    if (!old || limb.order > 1 || old.length < 0.15) return;
    const gained = radiusAt(limb, 0.05, to) / radiusAt(old, 0.05, from);
    if (gained > most) [most, which] = [gained, i];
  });
  return which;
}

/** So many more flower buds than before are worth a word. */
const MANY_MORE = 120;
/** The twigs on which flower buds have set, if they are many. */
function budded({ seed, kind, deeds }: Pick<Bonsai, "seed" | "kind" | "deeds">, limbs: readonly Limb[], from: number, to: number): number[] {
  const before = new Map(growLimbs(seed, deeds, from, undefined, kind).map((limb) => [limb.name, budsOn(limb, from).length]));
  const more = limbs.map((limb) => budsOn(limb, to).length - (before.get(limb.name) ?? 0));
  return more.reduce((sum, one) => sum + Math.max(one, 0), 0) < MANY_MORE ? [] : more.flatMap((one, i) => (one > 0 ? [i] : []));
}

/** `limbs` are those at the later of the two ages. */
export function newsBetween(tree: Pick<Bonsai, "seed" | "kind" | "deeds">, limbs: readonly Limb[], from: number, to: number): News | undefined {
  const shoots = limbs.flatMap((limb, i) => {
    const at = answeredAt(limb);
    return at > from && at <= to ? [i] : [];
  });
  const woke = shoots.filter((i) => /![^/~+!]*$/.test(limbs[i]!.name)).length;
  const freed = new Set(tree.deeds.flatMap((deed) => (deed.do === "wire" && deed.at + WIRE_STAYS > from && deed.at + WIRE_STAYS <= to ? [deed.limb] : [])));
  // One that was wired again since still has a wire on it.
  const set = limbs.flatMap(({ name, wiredAt }, i) => (freed.has(name) && wiredAt === undefined ? [i] : []));

  const blooming = HABITS[tree.kind].flowers && from >= 0 ? budded(tree, limbs, from, to) : [];
  const silver = limbs.flatMap(({ dead }, i) => (dead?.stripped.some(({ at }) => at + SILVER_AFTER > from && at + SILVER_AFTER <= to) ? [i] : []));

  const rooted = baredAt(tree.deeds).some((at) => at + ROOTS_TAKE > from && at + ROOTS_TAKE <= to);

  const words = [
    ...(set.length > 0 ? [set.length === 1 ? "the wire came off, and the branch stayed as you bent it" : "the wires came off, and the branches stayed as you bent them"] : []),
    ...(rooted ? ["the roots have thickened at the foot of the trunk"] : []),
    ...(silver.length > 0 ? ["the wood you stripped has turned silver"] : []),
    ...(blooming.length > 0 ? ["flower buds have set on the short twigs. They open in spring"] : []),
    // Shoots from bare wood come seldom, so they are the news.
    ...(woke > 0 ? [wokeWords(woke)] : shoots.length > 0 ? [cutWords(shoots.length)] : []),
  ].join(". ");
  if (words) return { which: new Set([...set, ...silver, ...blooming, ...shoots]), words: words.replace(/(^|\. )[a-z]/g, (first) => first.toUpperCase()) };

  const thick = thickened(tree, limbs, from, to);
  if (thick < 0) return undefined;
  const { name } = limbs[thick]!;
  return { which: new Set([thick]), words: `${TRUNK.test(name) ? "The trunk" : BRANCH.test(name) ? "This branch" : "This wood"} is thicker than when you last saw it` };
}
