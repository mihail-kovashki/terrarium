import type * as THREE from "three";
import { landscapeOf } from "../../landscape";
import { askCalm } from "../../render/calm";
import type { OrbitCamera } from "../../render/camera";
import { createFindsView } from "../../render/finds";
import type { ItemsView } from "../../render/items";
import { live, type Climate, type Find } from "../../sim/finds";
import type { JarState } from "../../sim/state";
import { asTold, sayFinds } from "../findWords";
import { NOW, RESTS, type Extra } from "./extra";

/** What may happen in each group of landscapes. */
const CLIMATES: Record<string, Climate> = {
  Woods: { mushrooms: 4, shoot: 3, leaves: 3, acorn: 1, snail: 1 },
  "Meadows and gardens": { flower: 4, shoot: 3, leaves: 2, mushrooms: 1, snail: 2 },
  "Dry places": { bloom: 5, shoot: 3 },
  "Mountains and moors": { flower: 2, shoot: 3, leaves: 1, mushrooms: 1, snail: 1 },
  Coasts: { shoot: 3, snail: 2, flower: 1 },
  Water: { shoot: 3, snail: 2, leaves: 1 },
  Winter: { shoot: 3, acorn: 1, leaves: 1 },
  Night: { mushrooms: 3, shoot: 3, snail: 1 },
  Storybook: { mushrooms: 4, snail: 3, flower: 2, shoot: 2 },
  Imagined: { shoot: 3, mushrooms: 2, snail: 2, flower: 1 },
};
const ELSEWHERE: Climate = { shoot: 1 };
/** Nothing of the land comes up in an aquarium. */
const UNDER_WATER: Climate = { shoot: 3, snail: 1 };

/** The words go away by themselves after this long. */
const READ_MS = 25_000;
const CLOSE = 2;

interface Options {
  state: JarState;
  items: ItemsView;
  scene: THREE.Scene;
  orbit: OrbitCamera;
  /** Whether the plants are still growing to today. What came by itself waits for them. */
  waits(): boolean;
  /** Called when something came, so that it is saved. */
  changed(): void;
}

/**
 * The experiment "life": while nobody looks, small things come by themselves.
 * They come up as the jar is opened, and one sentence says what to look for.
 */
export function createLife({ state, items, scene, orbit, waits, changed }: Options): Extra {
  const view = createFindsView(state, items);
  scene.add(view.group);
  const calm = askCalm();
  const words = document.querySelector<HTMLElement>("#noticed")!;
  const text = document.querySelector<HTMLElement>("#noticed-text")!;
  const look = document.querySelector<HTMLButtonElement>("#noticed-show")!;
  let opened = false;
  let begins = true;
  let fresh: readonly Find[] = [];
  /** What came and has not been shown yet. */
  const coming: Find[] = [];
  let next = 0;
  let timer = 0;

  const hide = () => void (words.hidden = true);
  const linger = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(hide, READ_MS);
  };
  look.addEventListener("click", () => {
    const find = fresh[next++ % fresh.length];
    const at = find && view.placeOf(find);
    if (!at) return hide();
    const azimuth = view.sideOf(find);
    orbit.travel({ at: { x: at.x, y: at.y + 0.08, z: at.z }, distance: CLOSE, polar: 1.12, ...(azimuth === undefined ? {} : { azimuth }) });
    look.textContent = fresh.length > 1 ? "Show the next" : "Show me";
    linger();
  });
  document.querySelector("#noticed-close")!.addEventListener("click", hide);
  // Whoever has begun to do something else has read it.
  for (const bar of document.querySelectorAll(".bar")) bar.addEventListener("pointerdown", hide);

  return {
    step({ seconds, watching }) {
      // The jar of long ago had none of this yet.
      view.group.visible = !watching;
      if (watching) return RESTS;
      const climate = state.soil.vessel.water === undefined ? CLIMATES[landscapeOf(state.landscape).group] ?? ELSEWHERE : UNDER_WATER;
      const came = live(state, climate, items.water, begins);
      begins = false;
      view.show();
      if (came.length > 0) coming.push(...came);
      if (came.length > 0 && !calm.matches) view.hold(came);
      const news = coming.length > 0 && !waits() ? coming.splice(0) : [];
      if (news.length > 0) {
        fresh = asTold(news);
        if (!calm.matches) view.welcome(fresh);
        next = 0;
        text.textContent = sayFinds(fresh, state.items, !opened);
        opened = true;
        look.textContent = "Show me";
        words.hidden = false;
        linger();
        changed();
      }
      if (coming.length === 0) opened = true;
      return view.step(seconds) || news.length > 0 ? NOW : RESTS;
    },
  };
}
