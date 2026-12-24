import { createRandom, deriveSeed } from "../random";
import { between } from "../shapes/kit";
import { DAY_MS } from "../growth";
import { rounded, type Bonsai } from "./keep";
import { HABITS } from "./kinds";
import { collarOf, growLimbs, SPROUTS, type Cut, type Deed, type Limb, type Sprout } from "./tree";

/** What is left counts with all that comes within this time, so that nothing wakes twice. The longest is autumn. */
const SOON = (SPROUTS.first + SPROUTS.over + 8) * DAY_MS;
/**
 * How long all its branches together have to be for each unit of trunk, and its twigs for each unit of a branch. A
 * new tree has about 6 and 2 to 3. One with only its top third left keeps a bare trunk, because that is a shape one may want.
 */
const ENOUGH = { trunk: 1, branch: 0.5 };
/** Where shoots come: from here on, this far apart, and none this close to a branch that is there. */
const ON_TRUNK = { first: 0.26, apart: 0.125, clear: 0.07, most: 8 };
const ON_BRANCH = { first: 0.05, apart: 0.075, clear: 0.02, most: 4 };

/** Taken off at its foot, it never comes back. */
const lives = (limb: Limb): boolean => limb.cutAt === undefined || limb.length >= collarOf(limb);
const parentOf = (name: string): string => name.replace(/[/~+!][^/~+!]*$/, "");

/**
 * The buds that wake in bare wood after the cuts made at this moment. As with real elms and maples, a tree that lost
 * nearly all its branches shoots from the trunk itself, and a branch that lost its twigs does the same.
 */
export function sproutsAfter({ seed, kind }: Pick<Bonsai, "seed" | "kind">, deeds: readonly Deed[], at: number): Sprout[] {
  const cuts = deeds.filter((deed): deed is Cut => deed.do === "cut" && deed.at === at);
  if (cuts.length === 0 || !HABITS[kind].wakens) return [];
  const limbs = growLimbs(seed, deeds, at + SOON, undefined, kind);
  const now = new Map(growLimbs(seed, deeds, at, undefined, kind).map((limb) => [limb.name, limb]));
  const names = new Set(cuts.map(({ limb }) => limb));
  const children = new Map<string, Limb[]>();
  for (const limb of limbs) {
    if (limb.parent < 0 || !lives(limb)) continue;
    const { name } = limbs[limb.parent]!;
    children.set(name, [...(children.get(name) ?? []), limb]);
  }
  const random = createRandom(deriveSeed(seed, Math.round(at) % 0x7fffffff));
  const season = cuts[0]!.in;
  const wake = (limb: Limb | undefined, { first, apart, clear, most }: typeof ON_TRUNK): Sprout[] => {
    // Only wood that is there already.
    if (!limb) return [];
    const taken = (children.get(limb.name) ?? []).filter(({ full }) => full > clear * 2);
    const found: Sprout[] = [];
    for (let s = Math.min(first, limb.length * 0.4); s < limb.length - 0.03 && found.length < most; s += apart) {
      const from = rounded(s + between(random, -0.2, 0.2) * apart);
      if (taken.some(({ foot }) => Math.abs(foot - from) < clear)) continue;
      found.push({ do: "sprout", at, limb: limb.name, from, ...(season && { in: season }) });
    }
    return found;
  };

  const trunks = limbs.filter(({ order }) => order === 0);
  const long = trunks.reduce((sum, { length }) => sum + length, 0);
  const branches = limbs.reduce((sum, limb) => sum + (limb.order === 1 && lives(limb) ? limb.full : 0), 0);
  const isBare = [...names].some((name) => (now.get(name)?.order ?? 2) <= 1) && branches < long * ENOUGH.trunk;
  const onTrunk = isBare ? trunks.flatMap(({ name }) => wake(now.get(name), name === "0" ? ON_TRUNK : { ...ON_TRUNK, first: 0.06 })) : [];

  const stripped = new Set([...names].map(parentOf));
  const onBranches = limbs.flatMap((limb) => {
    if (limb.order !== 1 || !stripped.has(limb.name) || !lives(limb) || limb.length < 0.1) return [];
    const twigs = (children.get(limb.name) ?? []).reduce((sum, { full }) => sum + full, 0);
    return twigs < limb.length * ENOUGH.branch ? wake(now.get(limb.name), { ...ON_BRANCH, apart: Math.max(ON_BRANCH.apart, limb.length / (ON_BRANCH.most + 1)) }) : [];
  });
  return [...onTrunk, ...onBranches];
}
