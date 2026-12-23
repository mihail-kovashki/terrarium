import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import type { ItemsView } from "../render/items";
import { findItem } from "../sim/items";
import { DEFAULT_VIEW, type JarState } from "../sim/state";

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
  /** Draws the jar as it is right now, so that it can be copied. */
  draw(): void;
}

const CLOSE = 2.3;

/** The small column of ways to look at the jar. */
/** The picture as it looks on the page. A filter over it, as an ink landscape has, is otherwise left out. */
function withFilter(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const { filter } = canvas.style;
  if (!filter) return canvas;
  const copy = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
  const context = copy.getContext("2d")!;
  // Safari has no filter here, and keeps the picture in colour.
  context.filter = filter;
  context.drawImage(canvas, 0, 0);
  return copy;
}

export function createViews(options: Options) {
  const { canvas, orbit, state, items } = options;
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
    whole: () => orbit.travel(DEFAULT_VIEW),
    front: () => orbit.travel({ ...DEFAULT_VIEW, azimuth: 0, polar: 1.5 }),
    above: () => orbit.travel({ ...DEFAULT_VIEW, azimuth: 0, polar: 0.02 }),
    closer,
    picture: () => {
      options.draw();
      withFilter(canvas).toBlob((blob) => {
        if (!blob) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "terrarium.png";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      });
    },
  };
  for (const [name, act] of Object.entries(actions)) {
    document.querySelector(`#view-${name}`)!.addEventListener("click", act);
  }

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
    p: actions.picture,
  };
  return {
    /** Returns whether the key was one of ours. */
    key({ key }: KeyboardEvent): boolean {
      keys[key]?.();
      return key in keys;
    },
  };
}
