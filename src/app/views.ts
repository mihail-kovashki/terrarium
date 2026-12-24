import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import type { ItemsView } from "../render/items";
import { findItem } from "../sim/items";
import type { JarState } from "../sim/state";

interface Options {
  canvas: HTMLCanvasElement;
  orbit: OrbitCamera;
  state: JarState;
  items: ItemsView;
  selected(): number | undefined;
  /** What the pointer is on, if it is on anything in the jar. */
  under(event: MouseEvent): THREE.Vector3 | undefined;
  /** Whether a double click is free to be used for looking closer. */
  free(): boolean;
}

const CLOSE = 2.3;

/** The small column of ways to look at the jar. */
export function createViews(options: Options) {
  const { canvas, orbit, state, items } = options;
  const { view } = state.soil.vessel;
  const top = new THREE.Vector3();

  /** Closer to the chosen thing, or otherwise to the middle of the ground. */
  const closer = () => {
    const id = options.selected();
    const item = id === undefined ? undefined : findItem(state, id);
    if (!item || !items.topOf(item.id, top)) {
      return orbit.travel({ at: { x: 0, y: 0.7, z: 0 }, distance: 3.6, polar: 1.2 });
    }
    const foot = items.footOf(item);
    const height = Math.max(top.y - foot, 0.15);
    orbit.travel({
      at: { x: item.x, y: foot + height * 0.45, z: item.z },
      distance: Math.min(Math.max(height * 3.2, 1.7), 4),
      polar: 1.2,
    });
  };
  const actions = {
    whole: () => orbit.travel(view),
    front: () => orbit.travel({ ...view, azimuth: 0, polar: 1.5 }),
    above: () => orbit.travel({ ...view, azimuth: 0, polar: 0.02 }),
    closer,
  };
  for (const [name, act] of Object.entries(actions)) {
    document.querySelector(`#view-${name}`)!.addEventListener("click", act);
  }

  // On a small screen they fold into one button, and fold again once one of them was used.
  const column = document.querySelector<HTMLElement>("#views")!;
  const fold = document.querySelector<HTMLButtonElement>("#views-fold")!;
  column.addEventListener("click", ({ target }) => {
    const open = fold.contains(target as Node) && !column.classList.contains("open");
    column.classList.toggle("open", open);
    fold.setAttribute("aria-expanded", String(open));
  });
  // Like any menu, it closes when the player turns to something else.
  window.addEventListener(
    "pointerdown",
    ({ target }) => {
      if (column.contains(target as Node)) return;
      column.classList.remove("open");
      fold.setAttribute("aria-expanded", "false");
    },
    { capture: true },
  );

  canvas.addEventListener("dblclick", (event) => {
    if (!options.free()) return;
    const point = options.under(event);
    if (!point) return actions.whole();
    orbit.travel({ at: { x: point.x, y: point.y, z: point.z }, distance: Math.min(orbit.view().distance, CLOSE) });
  });

  const keys: Record<string, () => void> = {
    h: actions.whole,
    v: actions.front,
    t: actions.above,
    f: actions.closer,
  };
  return {
    /** Returns whether the key was one of ours. */
    key({ key }: KeyboardEvent): boolean {
      keys[key]?.();
      return key in keys;
    },
  };
}
