import type { Item } from "../sim/items";
import type { JarState } from "../sim/state";
import type { Spot } from "../sim/whereabouts";
import { keptPerJar } from "./kept";

/** Somebody who may live in a jar. */
export interface Living {
  /** What they were last found doing. */
  model: string;
  /** Where, when that was not at home. */
  at?: Spot | undefined;
  /** The place they have picked for themselves, what it is beside, and where that stood. */
  own?: { by: number; x: number; z: number; spot: Spot; /** Whether the player has been told of it. */ told?: boolean } | undefined;
  /** Their home, while the player has chosen them somewhere else. */
  home?: Spot | undefined;
}
export interface Household {
  living: Record<string, Living>;
  /** The newest plant that somebody has looked at, or that was there before anybody was. */
  seen?: number;
  /** How old the jar was then. */
  seenAt?: number;
}
/** For each jar: the figures that may live there. */
const kept = keptPerJar("terrarium.residents");

export function householdOf({ seed }: Pick<JarState, "seed">): Household {
  const read = kept.read(seed);
  if (typeof read !== "object" || read === null) return { living: {} };
  if ("living" in read) return read as Household;
  // At first only what they were doing was kept.
  return { living: Object.fromEntries(Object.entries(read as Record<string, string>).map(([id, model]) => [id, { model }])) };
}

export const keepHousehold = ({ seed }: Pick<JarState, "seed">, house: Household): void => kept.keep(seed, house);

export const isAt = (item: Item, spot: Spot): boolean => item.x === spot.x && item.z === spot.z && item.turn === spot.turn;

/**
 * The jar as it is kept, copied and given away. While a figure is chosen away
 * from home, the jar has it where it is seen, but it still lives at home.
 */
export function atHome(state: JarState): JarState {
  const { living } = householdOf(state);
  const items = state.items.map((item) => {
    const { home, at } = living[item.id] ?? {};
    return home && at && isAt(item, at) ? { ...item, ...home } : item;
  });
  return items.some((item, i) => item !== state.items[i]) ? { ...state, items } : state;
}
