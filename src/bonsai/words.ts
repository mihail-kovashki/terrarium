import { beyond, passed, type Limb } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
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
  return twigs === 0 ? grown : `${grown}, with ${count(twigs, "twig")}`;
}

/** The shoots that came from cuts between two ages: at a cut, from a bud that a cut woke, or on from a clipped twig. */
export const answersBetween = (limbs: readonly Limb[], from: number, to: number): Set<number> =>
  new Set(
    limbs.flatMap(({ name, born, again }, i) => {
      const since = again ? again.at : /[~+][^/]*$/.test(name) ? born : -1;
      return since > from && since <= to ? [i] : [];
    }),
  );

export const answerWords = (shoots: number): string => (shoots === 1 ? "A new shoot has come where you cut" : `${shoots} new shoots have come where you cut`);
