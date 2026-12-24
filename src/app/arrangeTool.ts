import * as THREE from "three";
import type { Attention, ItemsView } from "../render/items";
import { groundHeight, type Ground } from "../sim/ground";
import { arrangedChange, arrangementOf, movedChange, placedChange, putOnTop, removeItem, together, type Change } from "../sim/history";
import {
  findItem,
  isPlant,
  nextItem,
  placeItem,
  placementOf,
  reachOf,
  restingHeight,
  SCALE,
  turnTowards,
  type Item,
  type Placement,
} from "../sim/items";
import { SPECIES } from "../sim/species";
import type { JarState } from "../sim/state";
import { FLOOR, fromCore, pullIn } from "../sim/vessel";
import { createEdit } from "./edit";
import type { Clipboard } from "./clipboard";
import type { Offer } from "./offers";
import { heldAbove, slopOf, type Picker } from "./pointer";

/** Movement smaller than this, in pixels, is a click and not a drag. */
/** A frame smaller than this, in pixels, does not show yet. */
const LEAST_FRAME = 4;
/** A finger that lifts within so many milliseconds pointed at a spot and did not look first where the thing in hand is. */
const TAP_MS = 250;

/** How long the pointer rests on a thing that was just put down before its bar comes, in milliseconds. */
const LINGER = 450;
/** How long a finger rests on a thing to add it to what is chosen, in milliseconds. */
const LONG_PRESS = 450;

/** Leaves are thin, so a pointer that just misses one still finds it. In pixels. */
const NEARBY = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]] as const;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.Camera;
  state: JarState;
  view: ItemsView;
  pick: Picker;
  /** Called whenever something moved or was chosen. */
  change(): void;
  record(change: Change, label: string): void;
  /** The distance between places that things keep to while they are dragged, or 0. */
  snap(): number;
  /** Takes what is put down if it is only to be planned. */
  plan(offer: Offer, item: Item, model?: string): boolean;
  /** Fetches models that may not be here yet. */
  fetch(models: readonly string[]): Promise<void>;
  /** How old a new plant is when it comes, or nothing for one that starts from the seed. */
  arrives?: ((kind: string) => number) | undefined;
  /** Whether a new plant opens a little once it stands. */
  unfolds?: (() => boolean) | undefined;
  /** Whether a press plants what is in hand and goes on holding it, instead of a click. */
  byHand: boolean;
  /** Called with how far something is pressed into the ground, and where. */
  pressedIn(distance: number, at: { x: number; z: number }): void;
  /** What was copied, which outlives this jar. */
  clipboard: Clipboard;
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
  /** The level that several things move along together, and where on it the pointer was last. */
  level: THREE.Plane;
  at: { x: number; z: number } | undefined;
  /** Copies that were made to be dragged away. */
  copied: Change | undefined;
}

/** A press that sets down what is in hand, and turns it, presses it in or draws it larger until it lets go. */
interface Planting {
  pointer: number;
  startX: number;
  startY: number;
  /** Where the thing was set down. */
  place: Placement;
  deepest: number;
}

/** Dragging this far, in pixels, begins to turn what is being planted, or to press it in or draw it up. The hand is never quite still. */
const TURNS_AFTER = 7;
const SINKS_AFTER = 14;
/** How far it turns and sinks for each pixel. */
const TURN_PER_PIXEL = 0.014;
const SINK_PER_PIXEL = 0.0022;
/** Up draws it larger, to about one and a half times within the length of a hand. */
const GROW_PER_PIXEL = 0.0035;
/** At most this much of a thing is pressed into the ground, and never more than that. */
const SINKS = { part: 0.3, most: 0.2 } as const;

const sizeOf = (scale: number) => Math.min(Math.max(scale, SCALE.smallest), SCALE.largest);
const past = (distance: number, slack: number) => Math.sign(distance) * Math.max(Math.abs(distance) - slack, 0);

/** What to call some things in the list of steps. */
function nameOf(items: readonly Item[]): string {
  const [item] = items;
  if (!item || items.length > 1) return `${items.length} things`;
  const label = SPECIES.get(item.kind)?.label ?? item.kind;
  return /^(Japanese|Venus)/.test(label) ? label : label.toLowerCase();
}

/** Picking up, moving and choosing the things in the jar. */
export function createArrangeTool(options: Options) {
  const { canvas, state, view, pick } = options;
  let drag: Drag | undefined;
  let hovered: number | undefined;
  /** Everything that is chosen, the latest last. */
  let chosen: ReadonlySet<number> = new Set();
  /** Whether the bar of the chosen thing waits, so that it doesn't cover what was just put down. */
  let quiet = false;
  let lingering: number | undefined;
  /** Resting on the thing brings the bar, as a click does. */
  const linger = (id: number | undefined) => {
    window.clearTimeout(lingering);
    if (!quiet || id === undefined || !chosen.has(id)) return;
    lingering = window.setTimeout(() => {
      quiet = false;
      show();
    }, LINGER);
  };
  /** The corner where a frame around several things was begun. */
  let frame: { pointer: number; x: number; y: number; before: ReadonlySet<number> } | undefined;
  const frameBox = document.querySelector<HTMLElement>("#frame")!;
  /** A new item on its way into the jar, and whether it is over a place it can go. */
  let carried: { offer: Offer; item: Item; over: boolean; /** The shape somebody asked for, instead of any. */ model?: string | undefined; /** How much larger than it came the player made it. */ sized: number } | undefined;
  /** Something new, for the hand or straight for the jar. */
  const fresh = (offer: Offer, wanted: Partial<Placement> = {}, model?: string): Item => {
    const item = nextItem(state, offer.kind, wanted, model ? [model] : offer.models);
    if (!options.arrives || !isPlant(item.kind)) return item;
    item.put = item.age = options.arrives(item.kind);
    if (options.unfolds?.()) view.arrive(item);
    return item;
  };
  const takeUp = (offer: Offer, model?: string, sized = 1) => {
    const item = fresh(offer, {}, model);
    item.scale = sizeOf(item.scale * sized);
    carried = { offer, item, over: false, model, sized };
  };
  let press: { x: number; y: number; at: number } | undefined;
  let planting: Planting | undefined;
  /** The finger that is looking for a place with what is in hand. It has no way to hover, so lifting it plants. */
  let aiming: number | undefined;

  const find = (event: PointerEvent) => {
    for (const offset of NEARBY) {
      const hit = view.pick(pick(event, offset));
      if (hit) return hit;
    }
    return undefined;
  };

  const show = () => {
    if ([...chosen].some((id) => !findItem(state, id))) {
      chosen = new Set([...chosen].filter((id) => findItem(state, id)));
    }
    if (hovered !== undefined && !findItem(state, hovered)) hovered = undefined;
    const attention: Attention = {
      hovered,
      selected: chosen,
      held: planting ? undefined : carried?.over ? carried.item.id : drag?.moving && chosen.size < 2 ? drag.id : undefined,
      carried: drag?.moving && chosen.size > 1 ? chosen : undefined,
    };
    view.attention = attention;
    view.sync(state, carried?.over ? carried.item : undefined);
    canvas.style.cursor =
      attention.held !== undefined || attention.carried ? "grabbing" : hovered !== undefined ? "pointer" : "";
    options.change();
  };

  const items = () => [...chosen].flatMap((id) => findItem(state, id) ?? []);
  /** The one chosen thing, if there is only one. */
  const only = () => (chosen.size === 1 ? items()[0] : undefined);
  const edit = createEdit({ state, view, chosen: items, record: (change, what, changed) => options.record(change, `${what} ${nameOf(changed)}`), changed: () => show(), fetch: options.fetch });

  /** A thing with everything it was grouped with. */
  const withGroup = (id: number): number[] => {
    const group = findItem(state, id)?.group ?? null;
    return group === null ? [id] : state.items.filter((item) => item.group === group).map((item) => item.id);
  };
  /** Chooses what was clicked. Shift adds it or takes it away, and Command picks one thing out of its group. */
  let resting: number | undefined;
  const choose = (id: number, { shiftKey, metaKey, ctrlKey }: Pick<PointerEvent, "shiftKey" | "metaKey" | "ctrlKey">) => {
    edit.finish();
    quiet = false;
    const ids = metaKey || ctrlKey ? [id] : withGroup(id);
    if (!shiftKey) chosen = new Set(ids);
    else if (chosen.has(id)) chosen = new Set([...chosen].filter((other) => !ids.includes(other)));
    else chosen = new Set([...chosen, ...ids]);
  };

  /** Copies of what is chosen, moved a little, as new things. Their groups are new as well. */
  const copies = (dx: number, dz: number, from: readonly Item[] = items()): Item[] => {
    const groups = new Map<number, number>();
    let group = Math.max(0, ...state.items.map((item) => item.group ?? 0));
    let id = state.nextId;
    return from.map((item) => {
      if (item.group !== null && !groups.has(item.group)) groups.set(item.group, ++group);
      return { ...item, id: id++, x: item.x + dx, z: item.z + dz, group: groups.get(item.group ?? -1) ?? null };
    });
  };
  /** Puts copies in the jar and chooses them. Not recorded yet. */
  const add = (added: readonly Item[]): Change => {
    for (const item of added) placeItem(state, item);
    chosen = new Set(added.map(({ id }) => id));
    return together(added.map(({ id }) => placedChange(id)));
  };

  const point = new THREE.Vector3();
  /** Puts copies where they fit, starting in the same place or beside it. */
  const putCopies = (from: readonly Item[], what: string, same: boolean) => {
    const apart = Math.min(0.5, 1.7 * Math.max(...from.map(reachOf)));
    let added = copies(0, 0, from);
    for (let i = same ? -1 : 0; i < 24; i++) {
      const angle = (i % 8) * (Math.PI / 4);
      const far = i < 0 ? 0 : apart * (1 + Math.floor(i / 8) * 0.5);
      const beside = copies(Math.cos(angle) * far, Math.sin(angle) * far, from);
      const covers = beside.some((one) => state.items.some((other) => Math.hypot(one.x - other.x, one.z - other.z) < 0.03));
      if (covers || !view.hasRoom(beside)) continue;
      added = beside;
      break;
    }
    options.record(add(added), `${what} ${nameOf(added)}`);
    show();
  };

  /** Everything whose middle is inside the frame that is being drawn. */
  const framed = (event: PointerEvent): number[] => {
    if (!frame) return [];
    const [left, right] = [Math.min(frame.x, event.clientX), Math.max(frame.x, event.clientX)];
    const [top, bottom] = [Math.min(frame.y, event.clientY), Math.max(frame.y, event.clientY)];
    Object.assign(frameBox.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${right - left}px`,
      height: `${bottom - top}px`,
    });
    frameBox.hidden = right - left + bottom - top < LEAST_FRAME;
    const box = canvas.getBoundingClientRect();
    return state.items.flatMap((item) => {
      point.set(item.x, view.footOf(item) + 0.08, item.z).project(options.camera);
      const x = box.left + ((point.x + 1) / 2) * box.width;
      const y = box.top + ((1 - point.y) / 2) * box.height;
      return x > left && x < right && y > top && y < bottom ? withGroup(item.id) : [];
    });
  };

  /** Where the pointer meets the ground, or a level a little above it. */
  const { vessel } = state.soil;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const ground = (event: PointerEvent, near: Item, above: number, offset: readonly [number, number] = [0, 0]) => {
    const { ray } = pick(event, offset);
    // Things go on whatever is pointed at, which can be the top of a rock.
    const on = strike(ray, view.groundUnder(near.id), above);
    if (on) return on;
    let spot = { x: near.x, z: near.z };
    // The ground's height depends on the spot and the other way round, so close in on it.
    for (let i = 0; i < 4; i++) {
      const [x, z] = pullIn(vessel, spot.x, spot.z, vessel.innerRadius);
      plane.constant = -(restingHeight(state.soil, { ...near, x, z }) + above);
      if (!ray.intersectPlane(plane, point)) return undefined;
      spot = { x: point.x, z: point.z };
    }
    return spot;
  };

  const snapped = (value: number) => {
    const step = options.snap();
    return step > 0 ? Math.round(value / step) * step : value;
  };

  /** The side of the jar that is seen, as an angle around it. */
  const sideSeen = () => Math.atan2(options.camera.position.x - vessel.view.at.x, options.camera.position.z - vessel.view.at.z);

  const carry = (event: PointerEvent, offset = heldAbove(event)) => {
    if (!carried) return;
    const { item } = carried;
    const spot = event.target === canvas ? ground(event, item, 0, offset) : undefined;
    const near = !!spot && fromCore(vessel, spot.x, spot.z) < vessel.innerRadius + 0.8;
    // What has a face looks at whoever puts it down, also after the jar was turned.
    const turn = turnTowards(item, sideSeen()) ?? item.turn;
    const place = near ? view.placeInHand(item, { ...placementOf(item), turn, x: snapped(spot.x), z: snapped(spot.z) }) : undefined;
    if (place) Object.assign(item, place);
    // Where there is no room, it stays at the last place that had some.
    carried.over = near && (!!place || carried.over);
    show();
  };

  /** Puts down what is in hand, and takes another like it if asked to. */
  const putDown = (again = false) => {
    if (!carried) return;
    const { item, offer, model, sized } = carried;
    if (options.plan(offer, item, model)) {
      // A plan is made in a row, so the next one is in hand at once.
      takeUp(offer, model, sized);
      return show();
    }
    carried = undefined;
    placeItem(state, item);
    options.record(placedChange(item.id), `Placed ${nameOf([item])}`);
    chosen = new Set(again ? [] : [item.id]);
    quiet = true;
    if (again) takeUp(offer, model, sized);
    show();
  };

  /** Sets down what is in hand where it hovers, and goes on holding it. */
  const beginPlanting = (event: PointerEvent): boolean => {
    if (!options.byHand || !carried?.over) return false;
    const { item } = carried;
    const high = view.extentOf(item.id)?.y ?? 0;
    planting = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      place: placementOf(item),
      deepest: Math.min(high * SINKS.part, SINKS.most),
    };
    show();
    return true;
  };
  /** Sideways turns it, down presses it in, and up draws it larger. */
  const goOnPlanting = (event: PointerEvent) => {
    if (!planting || !carried || event.pointerId !== planting.pointer) return;
    const { place, startX, startY, deepest } = planting;
    const { item } = carried;
    const turn = place.turn + past(event.clientX - startX, TURNS_AFTER) * TURN_PER_PIXEL;
    const down = past(event.clientY - startY, SINKS_AFTER);
    const sunk = Math.min(Math.max(down, 0) * SINK_PER_PIXEL, deepest);
    const scale = sizeOf(place.scale * Math.exp(Math.max(-down, 0) * GROW_PER_PIXEL));
    // Always from where it was set down, so that turning back brings it back.
    const next = view.placeInHand(item, { ...place, turn, scale, lift: place.lift - sunk });
    if (!next) return;
    options.pressedIn(Math.abs(next.lift - item.lift), next);
    carried.sized *= next.scale / item.scale;
    Object.assign(item, next);
    show();
  };
  /** Takes it back in hand, as if the press had not been. */
  const stopPlanting = () => {
    if (planting && carried) {
      carried.sized *= planting.place.scale / carried.item.scale;
      Object.assign(carried.item, planting.place);
    }
    planting = undefined;
  };

  /** Ends a drag where it is and records it. */
  const settle = () => {
    if (frame) {
      frame = undefined;
      frameBox.hidden = true;
    }
    edit.finish();
    stopPlanting();
    if (!drag) return;
    if (drag.moving) quiet = true;
    const { id, before, moving, copied, at } = drag;
    drag = undefined;
    const item = findItem(state, id);
    // Several things record their own move.
    if (item && moving && !at) {
      const raised = isPlant(item.kind) ? undefined : putOnTop(state, id);
      const moved = movedChange(id, before, placementOf(item), raised);
      options.record(copied ? together([copied, moved]) : moved, `${copied ? "Copied" : "Moved"} ${nameOf([item])}`);
    }
    show();
  };

  return {
    settle,
    edit,
    get quiet() {
      return quiet;
    },
    /** Somebody wants the tools of the chosen thing. */
    wake() {
      if (!quiet) return;
      quiet = false;
      show();
    },
    /** The one chosen thing, if there is only one. */
    get selected() {
      return only()?.id;
    },
    /** Everything that is chosen. */
    get chosen(): readonly Item[] {
      return items();
    },
    get carrying() {
      return carried?.offer;
    },
    /** The one chosen thing whose size is being changed. */
    get resizing(): number | undefined {
      return edit.doing === "Resized" ? only()?.id : undefined;
    },
    /** Turns what is in hand and makes it larger or smaller, before it is put down. Returns whether something is in hand. */
    adjust(angle: number, factor: number): boolean {
      if (!carried) return false;
      // While it is being planted, the pointer does this.
      if (planting) return true;
      const { item } = carried;
      const next = { ...placementOf(item), turn: item.turn + angle, scale: sizeOf(item.scale * factor) };
      const place = carried.over ? view.placeInHand(item, next) : next;
      if (!place) return true;
      carried.sized *= place.scale / item.scale;
      Object.assign(item, place);
      show();
      return true;
    },
    /** The shape that was asked for of what is in hand. Nothing means any of them, as it does for everything new. */
    get shapeInHand() {
      return carried?.model;
    },
    set shapeInHand(model: string | undefined) {
      if (!carried) return;
      takeUp(carried.offer, model);
      show();
    },
    /** Whether what is in hand comes in other shapes or poses. */
    get hasOthers() {
      return (carried?.offer.models.length ?? 0) > 1;
    },
    /** Goes on to the next shape or pose of what is in hand, and stays with it. */
    async nextInHand() {
      if (!carried || planting) return;
      const { models } = carried.offer;
      const model = models[(models.indexOf(carried.item.model ?? "") + 1) % models.length];
      const now = carried;
      if (model === undefined) return;
      await options.fetch([model]);
      if (carried !== now || planting) return;
      now.model = model;
      now.item.model = model;
      // It may be larger, and then it has to stand somewhere else.
      const place = view.placeInHand(now.item, placementOf(now.item));
      if (place) Object.assign(now.item, place);
      show();
    },
    get dragging() {
      return drag?.moving ?? false;
    },
    refresh: show,
    /** The one thing that is in hand, new or picked up again, and whether it is being planted. */
    get handled(): { id: number; kind: string; planting: boolean } | undefined {
      if (carried?.over) return { id: carried.item.id, kind: carried.item.kind, planting: planting !== undefined };
      const item = drag?.moving && chosen.size < 2 ? findItem(state, drag.id) : undefined;
      return item && { id: item.id, kind: item.kind, planting: false };
    },

    /** Takes a new item in hand, ready to be put down in the jar. */
    take(offer: Offer) {
      takeUp(offer);
      chosen = new Set();
      show();
    },
    /** Puts new things into the jar where a plan says, as one step. Gives back how many found room. */
    plant(wanted: readonly { offer: Offer; x: number; z: number; model?: string | undefined }[]): number {
      settle();
      const added: Item[] = [];
      for (const { offer, x, z, model } of wanted) {
        const item = fresh(offer, { x, z }, model);
        const place = view.placeInHand(item, item);
        if (!place) continue;
        Object.assign(item, place);
        placeItem(state, item);
        view.refresh(state);
        added.push(item);
      }
      if (added.length > 0) options.record(together(added.map(({ id }) => placedChange(id))), `Planted ${nameOf(added)}`);
      chosen = new Set(added.map(({ id }) => id));
      show();
      return added.length;
    },
    /** Puts a new item straight into the middle, for when there is no pointer to carry it with. */
    drop(offer: Offer) {
      const item = fresh(offer);
      Object.assign(item, view.placeAnywhere(item));
      item.turn = turnTowards(item, sideSeen()) ?? item.turn;
      carried = { offer, item, over: true, sized: 1 };
      putDown();
      view.expectLanding(item.id);
      // There is no pointer that could rest on it.
      quiet = false;
      show();
    },
    letGo() {
      settle();
      carried = undefined;
      chosen = new Set();
      show();
    },

    /** Returns whether the press landed on an item and is now ours. */
    press(event: PointerEvent): boolean {
      press = { x: event.clientX, y: event.clientY, at: event.timeStamp };
      if (carried) {
        // A finger has not moved over the jar before it lands there.
        if (!planting) carry(event);
        if (options.byHand && event.pointerType === "touch") {
          if (!carried.over) return false;
          aiming = event.pointerId;
          return true;
        }
        return planting ? false : beginPlanting(event);
      }
      if (drag || frame) return false;
      const hit = find(event);
      window.clearTimeout(resting);
      if (hit && event.pointerType === "touch") {
        resting = window.setTimeout(() => {
          if (!drag || drag.moving || drag.id !== hit.id) return;
          drag = undefined;
          // Lifting the finger is not a tap beside it, which would let go of everything.
          press = undefined;
          choose(hit.id, { shiftKey: true, metaKey: false, ctrlKey: false });
          navigator.vibrate?.(12);
          show();
        }, LONG_PRESS);
      }
      const item = hit && findItem(state, hit.id);
      if (!hit || !item) {
        if (!event.shiftKey) return false;
        frame = { pointer: event.pointerId, x: event.clientX, y: event.clientY, before: chosen };
        return true;
      }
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
        level: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y),
        at: undefined,
        copied: undefined,
      };
      return true;
    },

    move(event: PointerEvent) {
      if (planting) {
        // The release happened somewhere we could not see it.
        if (event.pointerId === planting.pointer && event.buttons === 0) {
          planting = undefined;
          return putDown(event.shiftKey);
        }
        return goOnPlanting(event);
      }
      if (carried) return carry(event);
      if (frame) {
        if (event.pointerId !== frame.pointer) return;
        if (event.buttons === 0) return settle();
        chosen = new Set([...frame.before, ...framed(event)]);
        return show();
      }
      if (!drag) {
        const next =
          event.buttons || event.target !== canvas ? undefined : find(event)?.id;
        if (next !== hovered) {
          hovered = next;
          show();
          linger(next);
        }
        return;
      }
      if (event.pointerId !== drag.pointer) return;
      // The release happened somewhere we could not see it.
      if (event.buttons === 0) return settle();
      const travel = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (!drag.moving && travel < slopOf(event)) return;
      if (!drag.moving) {
        edit.finish();
        // What is dragged is what was chosen, or else what was grabbed.
        if (!chosen.has(drag.id)) choose(drag.id, event);
        if (event.altKey) {
          const at = [...chosen].indexOf(drag.id);
          drag.copied = add(copies(0, 0));
          drag.id = [...chosen][at] ?? drag.id;
          view.sync(state);
        }
      }
      if (chosen.size > 1) {
        const on = pick(event).ray.intersectPlane(drag.level, point);
        if (!on) return;
        if (!drag.moving) {
          if (drag.copied) options.record(drag.copied, `Copied ${nameOf(items())}`);
          edit.begin("Moved");
          drag.moving = true;
        } else if (drag.at && !edit.move(on.x - drag.at.x, on.z - drag.at.z)) return;
        drag.at = { x: on.x, z: on.z };
        return show();
      }
      const item = findItem(state, drag.id);
      const spot = item && ground(event, item, drag.grip, heldAbove(event, travel));
      if (!item || !spot) return;
      drag.moving = true;
      Object.assign(
        item,
        view.placeInHand(item, {
          ...placementOf(item),
          x: snapped(spot.x + drag.offsetX),
          z: snapped(spot.z + drag.offsetZ),
        }),
      );
      show();
    },

    release(event: PointerEvent) {
      const cancelled = event.type === "pointercancel";
      if (event.button !== 0 && !cancelled) return;
      const still =
        press && Math.hypot(event.clientX - press.x, event.clientY - press.y) < slopOf(event);
      if (planting) {
        if (event.pointerId !== planting.pointer) return;
        if (cancelled) {
          stopPlanting();
          show();
        } else {
          planting = undefined;
          putDown(event.shiftKey);
        }
      } else if (carried && cancelled) {
        // The finger was swiping along the bar, and not taking anything out of it.
        carried = undefined;
        show();
      } else if (carried) {
        if (still && press && event.pointerType === "touch" && event.timeStamp - press.at < TAP_MS) carry(event, [0, 0]);
        // Either dragged here from the bar, or clicked. A drag on the canvas turned the camera.
        if (!cancelled && event.target === canvas && carried.over && (still || !press || event.pointerId === aiming)) putDown(event.shiftKey);
      } else if (frame && event.pointerId === frame.pointer) settle();
      else if (drag && event.pointerId === drag.pointer) {
        if (!drag.moving) choose(drag.id, event);
        settle();
      } else if (still && event.target === canvas && chosen.size > 0) {
        edit.finish();
        chosen = new Set();
        show();
      }
      press = aiming = undefined;
    },

    /** Forgets a drag that was not meant, and puts the thing back. */
    cancel() {
      window.clearTimeout(resting);
      press = aiming = undefined;
      if (planting) {
        stopPlanting();
        show();
      }
      if (!drag) return;
      const { id, before, moving, at } = drag;
      drag = undefined;
      const item = findItem(state, id);
      if (item && moving && !at) Object.assign(item, before);
      edit.finish();
      show();
    },
    /** Chooses the next thing in the jar, or the one before. Gives back what it is. */
    step(by: 1 | -1): string | undefined {
      settle();
      if (state.items.length === 0) return undefined;
      const now = state.items.findIndex(({ id }) => chosen.has(id));
      const next = state.items[(now < 0 && by < 0 ? state.items.length - 1 : now + by + state.items.length) % state.items.length]!;
      chosen = new Set([next.id]);
      quiet = false;
      show();
      return nameOf([next]);
    },
    chooseAll() {
      settle();
      chosen = new Set(state.items.map(({ id }) => id));
      quiet = false;
      show();
    },
    /** Puts copies of what is chosen beside it, or in the same place when there is no room. */
    copy() {
      settle();
      if (chosen.size > 0) putCopies(items(), "Copied", false);
    },
    /** Keeps what is chosen for pasting, here or in another jar. */
    keep() {
      settle();
      if (chosen.size > 0) options.clipboard.write({ ...state, items: items(), layers: [], scatter: [], lines: [], furrows: [], trails: [] });
    },
    async paste() {
      const kept = options.clipboard.read();
      if (kept.length === 0) return;
      await options.fetch(kept.flatMap(({ model }) => model ?? []));
      settle();
      putCopies(kept, "Pasted", true);
    },
    /** Makes a group of what is chosen, or takes it apart when it already is one. */
    group() {
      settle();
      if (chosen.size === 0) return;
      const before = arrangementOf(items());
      const [first] = items();
      const grouped = first!.group !== null && items().every(({ group }) => group === first!.group);
      if (!grouped && chosen.size < 2) return;
      const group = grouped ? null : Math.max(0, ...state.items.map((item) => item.group ?? 0)) + 1;
      for (const item of items()) item.group = group;
      const change = arrangedChange(before, arrangementOf(items()));
      if (change) options.record(change, grouped ? "Took a group apart" : "Made a group");
      show();
    },
    get grouped() {
      const all = items();
      return all.length > 0 && all[0]!.group !== null && all.every(({ group }) => group === all[0]!.group);
    },
    remove() {
      settle();
      if (chosen.size === 0) return;
      const label = `Removed ${nameOf(items())}`;
      options.record(together(items().map(({ id }) => removeItem(state, id))), label);
      show();
    },
  };
}

/** The first spot inside the jar where a ray meets the ground, or a level a little above it. */
function strike({ origin, direction }: THREE.Ray, ground: Ground, above: number) {
  if (!ground.lift || direction.y >= 0) return undefined;
  const STEP = 0.015;
  const { vessel } = ground.soil;
  const lowest = FLOOR + above;
  let t = Math.max((vessel.rim + above - origin.y) / direction.y, 0);
  for (; origin.y + direction.y * t > lowest; t += STEP) {
    const x = origin.x + direction.x * t;
    const z = origin.z + direction.z * t;
    if (fromCore(vessel, x, z) > vessel.innerRadius) continue;
    if (origin.y + direction.y * t <= groundHeight(ground, x, z) + above) return { x, z };
  }
  return undefined;
}

export type ArrangeTool = ReturnType<typeof createArrangeTool>;
