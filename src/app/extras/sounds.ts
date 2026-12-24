import type { Landscape } from "../../landscape";
import type { ItemsView } from "../../render/items";
import type { createSounds } from "../sound";
import { mixOf } from "../soundMix";
import { RESTS, type Extra } from "./extra";

/** How often the mix follows the clock. It glides, so nobody hears the steps. */
const LISTEN_MS = 1000;

export interface PlaceSounds extends Extra {
  /** The landscape as it shows now has changed. */
  hear(look: Landscape): void;
}

/** The experiment "sounds": what a place sounds like follows its landscape, the hour and the season. `hour` gives nothing while the light stays as it was made. */
export function createPlaceSounds(sounds: ReturnType<typeof createSounds>, items: ItemsView, hour: () => number | undefined): PlaceSounds {
  let place: Landscape | undefined;
  let last = -Infinity;
  const listen = () => place && sounds.setMix(mixOf(place, { hour: hour(), water: items.water !== undefined }));
  return {
    hear(look) {
      place = look;
      listen();
    },
    step({ now }) {
      if (now - last >= LISTEN_MS) {
        last = now;
        listen();
      }
      return RESTS;
    },
  };
}
