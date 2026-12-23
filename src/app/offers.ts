import type { ItemKind } from "../sim/items";
import type { Landscape } from "../sim/landscapes";
import { modelsOf } from "./models";

/** Something the player can put in the jar. */
export interface Offer {
  kind: ItemKind;
  /** Which of its kind's models it comes as. Left out when it is made in code. */
  look?: string;
  /** Its name in the bar, where there is only one of each kind. */
  label: string;
  /** Its name under "More", where it sits among others of its kind. */
  fullLabel: string;
}

const OFFERS = {
  moss: { kind: "moss", label: "Moss", fullLabel: "Moss" },
  fern: { kind: "fern", label: "Fern", fullLabel: "Fern" },
  vine: { kind: "vine", label: "Vine", fullLabel: "Vine" },
  river: { kind: "rock", look: "river", label: "Rock", fullLabel: "River stone" },
  craggy: { kind: "rock", look: "craggy", label: "Rock", fullLabel: "Craggy rock" },
  layered: { kind: "rock", look: "layered", label: "Rock", fullLabel: "Layered rock" },
  forest: { kind: "wood", look: "forest", label: "Wood", fullLabel: "Mossy log" },
  driftwood: { kind: "wood", look: "driftwood", label: "Wood", fullLabel: "Driftwood" },
  root: { kind: "wood", look: "root", label: "Wood", fullLabel: "Weathered root" },
} satisfies Record<string, Offer>;

type OfferName = keyof typeof OFFERS;

const FIRST: Record<Landscape, readonly OfferName[]> = {
  forest: ["moss", "fern", "vine", "river", "forest"],
};

export interface Offers {
  /** What is in the bar itself. */
  first: readonly Offer[];
  /** What is one click further away. */
  more: readonly Offer[];
}

/** A landscape only decides what comes first. Everything is always on offer. */
export function offers(landscape: Landscape): Offers {
  const first = FIRST[landscape];
  const names = Object.keys(OFFERS) as OfferName[];
  return {
    first: first.map((name) => OFFERS[name]),
    more: names.filter((name) => !first.includes(name)).map((name) => OFFERS[name]),
  };
}

export const modelsFor = ({ kind, look }: Offer): readonly string[] => modelsOf(kind, look);
