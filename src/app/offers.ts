import { landscapeOf } from "../landscape";
import type { ItemKind } from "../sim/items";
import { SPECIES } from "../sim/species";
import { FAMILIES, modelsOf } from "./models";

/** Something the player can put in the jar. */
export interface Offer {
  /** A plant's kind, or the family of a model, such as "rock-river". */
  name: string;
  kind: ItemKind;
  label: string;
  group: string;
  /** The models it comes as, one of which is picked each time. Empty when it is made in code. */
  models: readonly string[];
}

const GROUPS: Record<string, string> = { rock: "rocks", wood: "wood", ornament: "ornaments" };

const OFFERS: ReadonlyMap<string, Offer> = new Map(
  [
    ...[...SPECIES].map(([kind, { label, group }]) => ({ name: kind, kind, label, group, models: [] })),
    ...FAMILIES.map((family) => ({
      name: `${family.kind}-${family.look}`,
      kind: family.kind,
      label: family.label,
      group: GROUPS[family.kind] ?? family.kind,
      models: modelsOf(family),
    })),
  ].map((offer) => [offer.name, offer]),
);

export interface Offers {
  /** What is in the bar itself. */
  first: readonly Offer[];
  /** What is one click further away. */
  more: readonly Offer[];
  /** The groups of plants that suit the landscape best. */
  nearest: readonly string[];
}

/** A landscape only decides what comes first. Everything is always on offer. */
export function offers(landscape: string): Offers {
  const first = landscapeOf(landscape).first.flatMap((name) => OFFERS.get(name) ?? []);
  const groups = first.flatMap(({ name, group }) => (SPECIES.has(name) ? [group] : []));
  const count = (group: string) => groups.filter((one) => one === group).length;
  const nearest = [...new Set(groups)].sort((a, b) => count(b) - count(a)).slice(0, 2);
  return { first, more: [...OFFERS.values()].filter((offer) => !first.includes(offer)), nearest };
}

/** What goes by this name, if this version has it. */
export const offerNamed = (name: string): Offer | undefined => OFFERS.get(name);
