import * as THREE from "three";
import type { Attention, ItemsView } from "../render/items";
import { groundHeight, type Ground } from "../sim/ground";
import { trimPlant } from "../sim/growth";
import { movedChange, placedChange, putOnTop, removeItem, type Change } from "../sim/history";
import {
  findItem,
  isPlant,
  nextItem,
  placeItem,
  placementOf,
  restingHeight,
  type Item,
  type Placement,
} from "../sim/items";
import { JAR } from "../sim/jar";
import type { JarState } from "../sim/state";
import { modelsFor, type Offer } from "./offers";
import type { Picker } from "./pointer";

/** Movement smaller than this, in pixels, is a click and not a drag. */
const CLICK_SLOP = 4;

/** Leaves are thin, so a pointer that just misses one still finds it. In pixels. */
const NEARBY = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]] as const;

interface Options {
  canvas: HTMLCanvasElement;
  state: JarState;
  view: ItemsView;
  pick: Picker;
  /** Called whenever something moved or was chosen. */
  change(): void;
  record(change: Change): void;
}

interface Drag {
  pointer: number;
  id: number;
  startX: number;
  startY: number;
  /** From the pointer's place on the ground to the item's. */
  offsetX: number;
  offsetZ: number;
  /** Height above the ground of the point that was grabbed. */
  grip: number;
  before: Placement;
  moving: boolean;
}

/** Picking up, moving and choosing the things in the jar. */
export function createArrangeTool(options: Options) {
  const { canvas, state, view, pick } = options;
  let drag: Drag | undefined;
  let hovered: number | undefined;
  let selected: number | undefined;
  /** A new item on its way into the jar, and whether it is over a place it can go. */
  let carried: { offer: Offer; item: Item; over: boolean } | undefined;
  let press: { x: number; y: number } | undefined;

  const find = (event: PointerEvent) => {
    for (const offset of NEARBY) {
      const hit = view.pick(pick(event, offset));
      if (hit) return hit;
    }
    return undefined;
  };

  const show = () => {
    if (selected !== undefined && !findItem(state, selected)) selected = undefined;
    if (hovered !== undefined && !findItem(state, hovered)) hovered = undefined;
    const attention: Attention = {
      hovered,
      selected,
      held: carried?.over ? carried.item.id : drag?.moving ? drag.id : undefined,
    };
    view.attention = attention;
    view.sync(state, carried?.over ? carried.item : undefined);
    canvas.style.cursor =
      attention.held !== undefined ? "grabbing" : hovered !== undefined ? "pointer" : "";
    options.change();
  };

  /** Where the pointer meets the ground, or a level a little above it. */
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const point = new THREE.Vector3();
  const ground = (event: PointerEvent, near: Item, above: number) => {
    const { ray } = pick(event);
    // Things go on whatever is pointed at, which can be the top of a rock.
    const on = strike(ray, view.groundUnder(near.id), above);
    if (on) return on;
    let spot = { x: near.x, z: near.z };
    // The ground's height depends on the spot and the other way round, so close in on it.
    for (let i = 0; i < 4; i++) {
      const inside = Math.min(1, JAR.innerRadius / (Math.hypot(spot.x, spot.z) || 1));
      plane.constant = -(
        restingHeight(state.soil, { ...near, x: spot.x * inside, z: spot.z * inside }) + above
      );
      if (!ray.intersectPlane(plane, point)) return undefined;
      spot = { x: point.x, z: point.z };
    }
    return spot;
  };

  const carry = (event: PointerEvent) => {
    if (!carried) return;
    const { item } = carried;
    const spot = event.target === canvas ? ground(event, item, 0) : undefined;
    const near = !!spot && Math.hypot(spot.x, spot.z) < JAR.innerRadius * 1.7;
    const place = near ? view.placeInHand(item, { ...placementOf(item), ...spot }) : undefined;
    if (place) Object.assign(item, place);
    // Where there is no room, it stays at the last place that had some.
    carried.over = near && (!!place || carried.over);
    show();
  };

  const putDown = () => {
    if (!carried) return;
    const { item } = carried;
    carried = undefined;
    placeItem(state, item);
    options.record(placedChange(item.id));
    selected = item.id;
    show();
  };

  /** Ends a drag where it is and records it. */
  const settle = () => {
    if (!drag) return;
    const { id, before, moving } = drag;
    drag = undefined;
    const item = findItem(state, id);
    if (item && moving) {
      const raised = isPlant(item.kind) ? undefined : putOnTop(state, id);
      options.record(movedChange(id, before, placementOf(item), raised));
    }
    show();
  };

  return {
    settle,
    get selected() {
      return selected;
    },
    get carrying() {
      return carried?.offer;
    },
    get dragging() {
      return drag?.moving ?? false;
    },
    refresh: show,

    /** Takes a new item in hand, ready to be put down in the jar. */
    take(offer: Offer) {
      carried = { offer, item: nextItem(state, offer.kind, {}, modelsFor(offer)), over: false };
      selected = undefined;
      show();
    },
    /** Puts a new item straight into the middle, for when there is no pointer to carry it with. */
    drop(offer: Offer) {
      const item = nextItem(state, offer.kind, {}, modelsFor(offer));
      Object.assign(item, view.placeAnywhere(item));
      carried = { offer, item, over: true };
      putDown();
      view.expectLanding(item.id);
    },
    letGo() {
      settle();
      carried = undefined;
      selected = undefined;
      show();
    },

    /** Returns whether the press landed on an item and is now ours. */
    press(event: PointerEvent): boolean {
      press = { x: event.clientX, y: event.clientY };
      if (carried) {
        // A finger has not moved over the jar before it lands there.
        carry(event);
        return false;
      }
      if (drag) return false;
      const hit = find(event);
      const item = hit && findItem(state, hit.id);
      if (!hit || !item) return false;
      const grip = Math.max(hit.point.y - view.footOf(item), 0);
      const spot = ground(event, item, grip) ?? item;
      drag = {
        pointer: event.pointerId,
        id: item.id,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: item.x - spot.x,
        offsetZ: item.z - spot.z,
        grip,
        before: placementOf(item),
        moving: false,
      };
      return true;
    },

    move(event: PointerEvent) {
      if (carried) return carry(event);
      if (!drag) {
        const next =
          event.buttons || event.target !== canvas ? undefined : find(event)?.id;
        if (next !== hovered) {
          hovered = next;
          show();
        }
        return;
      }
      if (event.pointerId !== drag.pointer) return;
      // The release happened somewhere we could not see it.
      if (event.buttons === 0) return settle();
      const travel = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (!drag.moving && travel < CLICK_SLOP) return;
      const item = findItem(state, drag.id);
      const spot = item && ground(event, item, drag.grip);
      if (!item || !spot) return;
      drag.moving = true;
      selected = item.id;
      Object.assign(
        item,
        view.placeInHand(item, {
          ...placementOf(item),
          x: spot.x + drag.offsetX,
          z: spot.z + drag.offsetZ,
        }),
      );
      show();
    },

    release(event: PointerEvent) {
      const cancelled = event.type === "pointercancel";
      if (event.button !== 0 && !cancelled) return;
      const still =
        press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < CLICK_SLOP;
      if (carried) {
        // Either dragged here from the bar, or clicked. A drag on the canvas turned the camera.
        if (!cancelled && event.target === canvas && carried.over && (still || !press)) putDown();
      } else if (drag && event.pointerId === drag.pointer) {
        selected = drag.id;
        settle();
      } else if (still && event.target === canvas && selected !== undefined) {
        selected = undefined;
        show();
      }
      press = undefined;
    },

    /** Turns or resizes the chosen item. Several calls can later be recorded as one step. */
    adjust(change: { turn?: number; grow?: number }) {
      const item = selected === undefined ? undefined : findItem(state, selected);
      if (!item) return;
      Object.assign(
        item,
        view.placeInJar(item, {
          ...placementOf(item),
          turn: item.turn + (change.turn ?? 0),
          scale: item.scale * (change.grow ?? 1),
        }),
      );
      show();
    },
    /** Trims the chosen plant, or lets it grow back when the amount is negative. */
    trim(amount: number) {
      const item = selected === undefined ? undefined : findItem(state, selected);
      if (!item || !isPlant(item.kind)) return;
      trimPlant(item, amount);
      show();
    },
    remove() {
      settle();
      if (selected === undefined) return;
      options.record(removeItem(state, selected));
      show();
    },
  };
}

/** The first spot inside the jar where a ray meets the ground, or a level a little above it. */
function strike({ origin, direction }: THREE.Ray, ground: Ground, above: number) {
  if (!ground.lift || direction.y >= 0) return undefined;
  const STEP = 0.015;
  const lowest = JAR.floor + above;
  let t = Math.max((JAR.rim + above - origin.y) / direction.y, 0);
  for (; origin.y + direction.y * t > lowest; t += STEP) {
    const x = origin.x + direction.x * t;
    const z = origin.z + direction.z * t;
    if (Math.hypot(x, z) > JAR.innerRadius) continue;
    if (origin.y + direction.y * t <= groundHeight(ground, x, z) + above) return { x, z };
  }
  return undefined;
}

export type ArrangeTool = ReturnType<typeof createArrangeTool>;
