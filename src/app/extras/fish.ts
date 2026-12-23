import type * as THREE from "three";
import type { Landscape } from "../../landscape";
import { createFish } from "../../render/fish";
import type { ItemsView } from "../../render/items";
import { groundHeight } from "../../sim/ground";
import type { JarState } from "../../sim/state";
import type { Extra } from "./extra";

export interface Fish extends Extra {
  /** Whether any swim now. */
  readonly out: boolean;
  dress(look: Landscape): void;
  /** Moves them on by themselves, as a film does. */
  swim(seconds: number): void;
}

/** A few fish come by themselves, as soon as there is water enough. They swim when the jar is awake, so `main.ts` decides how often to draw them. */
export function createFishInJar(state: JarState, items: ItemsView, scene: THREE.Scene): Fish {
  const { vessel } = state.soil;
  const fish = createFish(state.seed);
  scene.add(fish.mesh);
  const pool = () => {
    const { water: level, lying: { tops } } = items;
    return level === undefined ? undefined : { vessel, level, floor: (x: number, z: number) => groundHeight(tops, x, z) };
  };
  let swum = 0;
  return {
    get out() {
      return fish.out;
    },
    dress: fish.dress,
    swim: (seconds) => fish.step(pool(), seconds),
    draw({ drift, watching }) {
      fish.step(watching ? undefined : pool(), Math.min(drift - swum, 0.2));
      swum = drift;
    },
  };
}
