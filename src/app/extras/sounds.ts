import type { Landscape } from "../../landscape";
import type { ItemsView } from "../../render/items";
import type { createSounds } from "../sound";
import { isPlant, type Item } from "../../sim/items";
import { mixOf } from "../soundMix";
import { RESTS, type Extra } from "./extra";

/** How often the mix follows the clock. It glides, so nobody hears the steps. */
const LISTEN_MS = 1000;

export interface PlaceSounds extends Extra {
  /** The landscape as it shows now has changed. */
  hear(look: Landscape): void;
}

/** The experiment "sounds": what a place sounds like follows its landscape, the hour and the season. Creatures come with the first plant. `hour` gives nothing while the light stays as it was made. */
export function createPlaceSounds(sounds: ReturnType<typeof createSounds>, state: { items: readonly Item[] }, items: ItemsView, hour: () => number | undefined): PlaceSounds {
  let place: Landscape | undefined;
  let last = -Infinity;
  const grows = () => state.items.some(({ kind }) => isPlant(kind));
  let grown = grows();
  let welcomed = grown;
  const listen = () => place && sounds.setMix(mixOf(place, { hour: hour(), water: items.water !== undefined, grown }));
  return {
    hear(look) {
      place = look;
      listen();
    },
    step({ now }) {
      const first = !welcomed && grows();
      if (first || now - last >= LISTEN_MS) {
        last = now;
        grown = grows();
        listen();
      }
      if (first) {
        welcomed = true;
        sounds.welcome();
      }
      return RESTS;
    },
  };
}
