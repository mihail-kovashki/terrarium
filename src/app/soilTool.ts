import type * as THREE from "three";
import { pullSoil, soilHeight, type Soil } from "../sim/soil";
import type { SoilView } from "../render/soil";
import { unitsPerPixel } from "./pointer";

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  view: SoilView;
  pick(event: PointerEvent): THREE.Raycaster;
  soil(): Soil;
  /** Whether the soil may take this shape. */
  allows(soil: Soil): boolean;
  /** Called as the soil moves under the pointer. */
  change(soil: Soil): void;
  /** Called with how far the ground really moved, which is less near its limits. */
  moved(distance: number): void;
  /** Called once when the player lets go, with the soil from before the drag. */
  finish(before: Soil): void;
}

/** Press on the soil and drag up or down: the ground follows the pointer. */
export function createSoilTool(options: Options) {
  const { canvas, camera, view, pick } = options;
  let active = false;
  let drag:
    | { pointer: number; x: number; z: number; startY: number; scale: number; before: Soil; amount: number }
    | undefined;

  /** Ends a drag where it is and records it. */
  const settle = () => {
    if (!drag) return;
    const { before } = drag;
    drag = undefined;
    if (options.soil() !== before) options.finish(before);
  };

  const find = (event: PointerEvent) =>
    pick(event).intersectObject(view.mesh)[0];

  return {
    settle,
    get active() {
      return active;
    },
    set active(next: boolean) {
      settle();
      active = next;
      if (!next) view.highlight(null);
    },
    /** Returns whether the press landed on the soil and is now ours. */
    press(event: PointerEvent): boolean {
      if (!active || drag) return false;
      const hit = find(event);
      if (!hit) return false;
      drag = {
        pointer: event.pointerId,
        x: hit.point.x,
        z: hit.point.z,
        startY: event.clientY,
        scale: unitsPerPixel(camera, hit.distance, canvas.clientHeight),
        before: options.soil(),
        amount: 0,
      };
      return true;
    },
    move(event: PointerEvent) {
      if (!active) return;
      if (!drag) {
        view.highlight(event.buttons ? null : (find(event)?.point ?? null));
        return;
      }
      if (event.pointerId !== drag.pointer) return;
      // The release happened somewhere we could not see it.
      if (event.buttons === 0) return settle();
      const { x, z, before } = drag;
      const was = soilHeight(options.soil(), x, z);
      const amount = (drag.startY - event.clientY) * drag.scale;
      // Where it can't follow the pointer all the way, it goes as far as it can.
      for (const part of [1, 0.6, 0.3]) {
        const reached = drag.amount + (amount - drag.amount) * part;
        const next = reached === 0 ? before : pullSoil(before, x, z, reached);
        if (!options.allows(next)) continue;
        drag.amount = reached;
        options.change(next);
        break;
      }
      options.moved(Math.abs(soilHeight(options.soil(), x, z) - was));
    },
    release(event: PointerEvent) {
      if (event.pointerId === drag?.pointer) settle();
    },
  };
}
