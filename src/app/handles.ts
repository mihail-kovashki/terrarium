import * as THREE from "three";
import type { ItemsView } from "../render/items";
import { growthAt, looksAge } from "../sim/growth";
import { movedChange, trimmedChange, type Change } from "../sim/history";
import { findItem, isPlant, placementOf, SCALE, type Item, type Placement } from "../sim/items";
import type { JarState } from "../sim/state";
import type { ArrangeTool } from "./arrangeTool";

const TURN_PER_PIXEL = 0.013;
const GROW_PER_PIXEL = 0.006;
const TRIM_PER_PIXEL = 0.006;
/** Movement up to this, in pixels, is a click and not a drag. */
const CLICK_SLOP = 4;
/** A plant this young has nothing to cut yet. */
const TRIMMABLE = 0.03;

/** One thing about an item that can be changed by dragging its button, or with the slider it opens. */
interface Handle {
  button: HTMLButtonElement;
  name: string;
  drag(pixels: number): void;
  range(item: Item): [least: number, most: number];
  read(item: Item): number;
  write(item: Item, value: number): void;
}

/** The small bar above a chosen item: turn, resize, trim a plant or remove. */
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

  /** The slider that a click on one of the buttons opens, for whoever would not think of dragging it. */
  const amount = document.querySelector<HTMLInputElement>("#amount")!;
  let open: Handle | undefined;
  let shownFor: number | undefined;
  let dragged = false;
  const trimTitle = trim.title;
  const handles: Handle[] = [
    {
      button: turn,
      name: "Turn",
      drag: (pixels) => tool.adjust({ turn: pixels * TURN_PER_PIXEL }),
      range: () => [-Math.PI, Math.PI],
      read: (item) => Math.atan2(Math.sin(item.turn), Math.cos(item.turn)),
      write: (item, value) => tool.adjust({ turn: value - item.turn }),
    },
    {
      button: size,
      name: "Size",
      drag: (pixels) => tool.adjust({ grow: Math.exp(pixels * GROW_PER_PIXEL) }),
      range: () => [SCALE.smallest, SCALE.largest],
      read: (item) => item.scale,
      write: (item, value) => tool.adjust({ grow: value / item.scale }),
    },
    {
      // To the left cuts it back, and to the right lets it grow again.
      button: trim,
      name: "How much of the plant is left",
      drag: (pixels) => tool.trim(-pixels * TRIM_PER_PIXEL),
      range: (item) => [0, growthAt(item.age)],
      read: (item) => growthAt(looksAge(item)),
      write: (item, value) => {
        const back = value >= growthAt(item.age) - 0.005;
        tool.trim(back ? -1 : growthAt(looksAge(item)) - value);
      },
    },
  ];

  const chosen = () => (tool.selected === undefined ? undefined : findItem(state, tool.selected));
  const show = (handle: Handle | undefined) => {
    open = handle;
    amount.hidden = !handle;
    amount.setAttribute("aria-label", handle?.name ?? "");
    for (const { button } of handles) button.setAttribute("aria-pressed", String(button === handle?.button));
  };
  show(undefined);

  const refresh = (item: Item) => {
    trim.hidden = !isPlant(item.kind);
    const young = growthAt(item.age) < TRIMMABLE;
    if (trim.disabled !== young) {
      trim.disabled = young;
      trim.title = young ? "Too young to trim" : trimTitle;
    }
    if (!open) return;
    const [least, most] = open.range(item);
    amount.min = String(least);
    amount.max = String(most);
    // While it is held it already shows what the player asked for.
    if (!start) amount.value = String(open.read(item));
  };

  for (const handle of handles) {
    const { button, drag } = handle;
    let travel = 0;
    button.addEventListener("pointerdown", (event) => {
      begin();
      travel = 0;
      dragged = false;
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => {
      if (!start || !button.hasPointerCapture(event.pointerId)) return;
      const before = travel;
      travel += event.movementX;
      dragged ||= Math.abs(travel) > CLICK_SLOP;
      // Until it is clearly a drag, a click that slips a little changes nothing.
      if (dragged) drag(Math.abs(before) > CLICK_SLOP ? event.movementX : travel);
    });
    button.addEventListener("pointerup", finish);
    button.addEventListener("pointercancel", finish);
    button.addEventListener("click", () => {
      if (!dragged) show(open === handle ? undefined : handle);
      dragged = false;
    });
    button.addEventListener("keydown", (event) => {
      const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      begin();
      drag(direction * 12);
      finish();
    });
  }
  amount.addEventListener("input", () => {
    const item = chosen();
    if (!item || !open) return;
    if (!start) begin();
    open.write(item, Number(amount.value));
  });
  amount.addEventListener("change", finish);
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
      const item = top && chosen();
      if (item?.id !== shownFor) show(undefined);
      shownFor = item?.id;
      if (item) refresh(item);
      // It stays where it is while a handle is held, so that it does not slip from under the pointer.
      if (!top || start) return;
      top.project(camera);
      const x = ((top.x + 1) / 2) * window.innerWidth;
      const y = ((1 - top.y) / 2) * window.innerHeight;
      bar.style.left = `${Math.min(Math.max(x, 80), window.innerWidth - 80)}px`;
      bar.style.top = `${Math.max(y - 22, bar.offsetHeight + 16)}px`;
    },
  };
}
