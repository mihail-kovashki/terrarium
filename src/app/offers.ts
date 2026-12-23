import type { ItemKind } from "../sim/items";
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
  wood: { kind: "wood", label: "Wood", fullLabel: "Wood" },
} satisfies Record<string, Offer>;

type OfferName = keyof typeof OFFERS;

const FIRST: readonly OfferName[] = ["moss", "fern", "vine", "river", "wood"];

/** What is in the bar itself, and what is one click further away. Together they are always everything. */
export function offers(): { first: readonly Offer[]; more: readonly Offer[] } {
  const names = Object.keys(OFFERS) as OfferName[];
  return {
    first: FIRST.map((name) => OFFERS[name]),
    more: names.filter((name) => !FIRST.includes(name)).map((name) => OFFERS[name]),
  };
}

export const modelsFor = ({ kind, look }: Offer): readonly string[] => modelsOf(kind, look);
