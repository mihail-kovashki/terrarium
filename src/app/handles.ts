import * as THREE from "three";
import type { ItemsView } from "../render/items";
import { movedChange, trimmedChange, type Change } from "../sim/history";
import { findItem, isPlant, placementOf, type Item, type Placement } from "../sim/items";
import type { JarState } from "../sim/state";
import type { ArrangeTool } from "./arrangeTool";

const TURN_PER_PIXEL = 0.013;
const GROW_PER_PIXEL = 0.006;
const TRIM_PER_PIXEL = 0.006;

/** The small bar above a chosen item: drag to turn, drag to resize, drag to trim a plant, press to remove. */
export function createHandles(
  tool: ArrangeTool,
  view: ItemsView,
  state: JarState,
  record: (change: Change) => void,
) {
  const bar = document.querySelector<HTMLElement>("#handles")!;
  const turn = document.querySelector<HTMLButtonElement>("#turn")!;
  const size = document.querySelector<HTMLButtonElement>("#size")!;
  const trim = document.querySelector<HTMLButtonElement>("#trim")!;
  const remove = document.querySelector<HTMLButtonElement>("#remove")!;

  let start: { id: number; placement: Placement; trim: Item["trim"] } | undefined;
  const begin = () => {
    const item = tool.selected === undefined ? undefined : findItem(state, tool.selected);
    start = item && { id: item.id, placement: placementOf(item), trim: item.trim };
  };
  const finish = () => {
    const item = start && findItem(state, start.id);
    if (start && item) {
      const after = placementOf(item);
      if (after.turn !== start.placement.turn || after.scale !== start.placement.scale) {
        record(movedChange(start.id, start.placement, after));
      }
      if (item.trim !== start.trim) record(trimmedChange(start.id, start.trim, item.trim));
    }
    start = undefined;
  };

  const slider = (button: HTMLButtonElement, adjust: (pixels: number) => void) => {
    button.addEventListener("pointerdown", (event) => {
      begin();
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (start && button.hasPointerCapture(event.pointerId)) adjust(event.movementX);
    });
    button.addEventListener("pointerup", finish);
    button.addEventListener("pointercancel", finish);
    button.addEventListener("keydown", (event) => {
      const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      begin();
      adjust(direction * 12);
      finish();
    });
  };
  slider(turn, (pixels) => tool.adjust({ turn: pixels * TURN_PER_PIXEL }));
  slider(size, (pixels) => tool.adjust({ grow: Math.exp(pixels * GROW_PER_PIXEL) }));
  // To the left cuts it back, and to the right lets it grow again.
  slider(trim, (pixels) => tool.trim(-pixels * TRIM_PER_PIXEL));
  remove.addEventListener("click", () => tool.remove());

  const point = new THREE.Vector3();
  return {
    settle: finish,
    /** Keeps the bar above the chosen item as the camera or the item moves. */
    follow(camera: THREE.Camera) {
      const top =
        tool.selected === undefined || tool.dragging
          ? undefined
          : view.topOf(tool.selected, point);
      bar.hidden = !top;
      const chosen = top && findItem(state, tool.selected!);
      trim.hidden = !chosen || !isPlant(chosen.kind);
      // It stays where it is while a handle is held, so that it does not slip from under the pointer.
      if (!top || start) return;
      top.project(camera);
      const x = ((top.x + 1) / 2) * window.innerWidth;
      const y = ((1 - top.y) / 2) * window.innerHeight;
      bar.style.left = `${Math.min(Math.max(x, 80), window.innerWidth - 80)}px`;
      bar.style.top = `${Math.max(y - 22, 60)}px`;
    },
  };
}
