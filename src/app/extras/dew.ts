import type * as THREE from "three";
import { isWinter, type Landscape } from "../../landscape";
import { createDewView } from "../../render/dew";
import type { ItemsView } from "../../render/items";
import { dryItems, wetItems } from "../../render/shape";
import { createDew, dampnessOf, dewAtHour } from "../../sim/dew";
import type { Soil } from "../../sim/soil";
import type { JarState } from "../../sim/state";
import { createMister } from "../mister";
import type { Picker } from "../pointer";
import { NOW, RESTS, type Extra } from "./extra";

/** Drops run down the glass too quickly for fewer than 30 pictures a second. */
const DEW_FRAME_MS = 32;
/** How often the leaves dry a little, and dew settles or goes. */
const GATHER_MS = 1000;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  items: ItemsView;
  state: JarState;
  pick: Picker;
  sprays(): void;
  wiped(distance: number): void;
  /** The landscape as it shows now. */
  look(): Landscape;
  /** The hour it is in the jar. */
  hour(): number;
}

export interface DewAndMist extends Extra {
  mister: ReturnType<typeof createMister>;
  /** The ground or the water has changed, and hides other parts of the glass. */
  cover(soil: Soil, water: number | undefined): void;
  /** Dew follows the hour and what is in the jar. */
  gather(): void;
}

/** The experiment "dew": a breath of water on the glass, and a mister. */
export function createDewAndMist({ canvas, camera, scene, items, state, pick, sprays, wiped, look, hour }: Options): DewAndMist {
  const { vessel } = state.soil;
  const dew = createDew(vessel, state.seed);
  const view = createDewView(vessel, dew);
  const mister = createMister({ canvas, camera, vessel, items, dew, pick, wet: (place, seconds) => wetItems(place, seconds * 1.6), sprays, wiped });
  scene.add(mister.points);
  let onLeaves = 0;
  let gathered = -Infinity;
  let dried = performance.now();
  let since = 0;

  const gather = () => {
    const now = look();
    // It would be frozen in the winter that a season brings. Places where it is always dry have none.
    const frozen = "leaves" in now && isWinter(now);
    const dry = now.group === "Dry places" || now.group === "Far places";
    const amount = frozen || dry ? 0 : dewAtHour(hour()) * dampnessOf(state, items.water);
    dew.settle(amount);
    onLeaves = amount * 0.5;
  };
  return {
    mister,
    cover: dew.cover,
    gather,
    step({ now, seconds, awake }) {
      const misting = mister.step(seconds);
      if (now - gathered >= GATHER_MS) {
        gathered = now;
        gather();
        dryItems((now - dried) / 1000, onLeaves);
        dried = now;
      }
      since += seconds;
      if (since >= DEW_FRAME_MS / 1000 || misting) {
        view.show(dew.step(since, awake > 0));
        since = 0;
      }
      return misting ? NOW : dew.runs.length > 0 && awake > 0 ? DEW_FRAME_MS : RESTS;
    },
  };
}
