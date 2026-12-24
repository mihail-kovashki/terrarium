import type { Scene } from "three";
import { createFullSizeView } from "../../render/fullSize";
import type { ItemsView } from "../../render/items";
import { growthAt, looksAge } from "../../sim/growth";
import { isPlant } from "../../sim/items";
import type { ArrangeTool } from "../arrangeTool";
import { NOW, RESTS, type Extra } from "./extra";

/** A plant that is this grown already shows by itself how big it gets. */
const NEARLY = 0.85;
/** It comes a moment after the plant is over the jar, so that nothing flickers on the way there. In seconds. */
const AFTER = 0.18;
const COMES = 0.45;
/** After the plant is put down it goes slowly, so that one still sees what it will reach. */
const GOES = 1.3;

interface Options {
  scene: Scene;
  items: ItemsView;
  arrange: ArrangeTool;
}

/** While a young plant is in the hand or its size is being changed, it shows faintly around itself, full-grown. One that is cut to a shape stays in it. */
export function createFullSize({ scene, items, arrange }: Options): Extra {
  const view = createFullSizeView();
  scene.add(view.group);
  let shown = 0;
  let waited = 0;
  let held: number | undefined;

  return {
    step({ seconds, watching }) {
      const id = watching ? undefined : (arrange.handled?.id ?? arrange.resizing);
      const item = id === undefined ? undefined : items.drawn.find((one) => one.id === id);
      if (item && !item.cut && isPlant(item.kind) && growthAt(looksAge(item)) < NEARLY) {
        if (id !== held) {
          held = id;
          waited = 0;
          shown = 0;
        }
        waited += seconds;
        if (waited > AFTER) {
          view.follow(item, items.groundUnder(item.id), items.water);
          shown = Math.min(shown + seconds / COMES, 1);
        }
      } else {
        held = undefined;
        if (shown === 0) return RESTS;
        shown = Math.max(shown - seconds / GOES, 0);
      }
      view.show(shown);
      return shown < 1 ? NOW : RESTS;
    },
  };
}
