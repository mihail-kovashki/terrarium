import type * as THREE from "three";
import type { Landscape } from "../../landscape";
import type { ItemsView } from "../../render/items";
import { createSeasonal } from "../../render/seasonal";
import { atSeason, type SeasonName } from "../../render/seasons";
import type { JarState } from "../../sim/state";
import { createSeasonControl } from "../seasonControl";
import { NOW, RESTS, type Extra } from "./extra";

export interface Seasons extends Extra {
  /** The landscape at this moment of the jar's year. */
  bend(look: Landscape): Landscape;
  /** The season that the player picked. */
  readonly season: SeasonName;
  /** Whether leaves are falling. */
  readonly lively: boolean;
  /** Shows another time of the year for a while, as a film does. */
  hold(year: number | undefined): void;
  /** Moves what falls to where it is at this time, in seconds. */
  stir(time: number): void;
}

/** The experiment "seasons": the time of the year, and what it lays in the jar. `changed` is called while one season turns into another. Without `chosen`, only a film has seasons. */
export function createSeasons(state: JarState, items: ItemsView, scene: THREE.Scene, chosen: boolean, still: () => boolean, changed: () => void): Seasons {
  const control = chosen ? createSeasonControl(() => window.localStorage, state.seed, still) : undefined;
  const seasonal = createSeasonal(state.soil.vessel, state.seed);
  scene.add(seasonal.group);
  let shown: ReturnType<typeof atSeason> | undefined;
  let held: number | undefined;
  const stir = (time: number) => {
    const { water, lying: { tops } } = items;
    const strewn = shown && "strewn" in shown ? shown.strewn : undefined;
    seasonal.show(strewn, tops, water);
    seasonal.step(time, strewn, tops, water);
  };
  return {
    bend(look) {
      control?.offer(look);
      const year = held ?? control?.year;
      return (shown = year === undefined ? look : atSeason(look, year));
    },
    get season() {
      return control?.season ?? "summer";
    },
    get lively() {
      return seasonal.lively;
    },
    hold: (year) => void (held = year),
    stir,
    step({ seconds, drift }) {
      const turning = control?.step(seconds) ?? false;
      if (turning) changed();
      stir(drift);
      return turning ? NOW : RESTS;
    },
  };
}
