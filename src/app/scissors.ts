import * as THREE from "three";
import { createShears, type Bite } from "../bonsai/shears";
import type { ItemsView, SnipAim } from "../render/items";
import { createSnippedView } from "../render/snipped";
import { arrangedChange, arrangementOf, type Arrangement, type Change } from "../sim/history";
import { findItem } from "../sim/items";
import { withSnip } from "../sim/shapes/snip";
import { soilHeight } from "../sim/soil";
import type { JarState } from "../sim/state";
import { heldAbove, NEARBY, slopOf, type Picker } from "./pointer";

/** A stroke clips at places this many pixels apart. */
const EVERY_PX = 12;
/** How long the shears take to close and open again, in seconds. */
const CLOSES = 0.2;
/** A finger that lifts sooner than this has not seen what is lit, so it only shows that. A second tap close by cuts it. In milliseconds and pixels. */
const SEEN_MS = 350;
const SAME_PX = 40;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  state: JarState;
  items: ItemsView;
  pick: Picker;
  /** Whether the player asked for less movement. */
  calm(): boolean;
  /** Whether something else is in hand or lies over the jar now. The scissors are then put away. */
  taken(): boolean;
  /** Puts down everything else, and lets go of what is chosen. */
  clear(): void;
  /** A snip, for the sound. */
  snipped(): void;
  record(change: Change, label: string): void;
  changed(): void;
}

/**
 * The experiment "scissors". What would fall lights up under the pointer. A
 * click cuts it, and a stroke clips whatever it passes. Beside the plants, a
 * drag still turns the jar.
 */
export function createScissors({ canvas, camera, scene, state, items, pick, calm, taken, clear, snipped, record, changed }: Options) {
  const shears = createShears();
  const view = createSnippedView();
  scene.add(shears.group, view.group);

  const bar = document.querySelector<HTMLElement>("#snipping")!;

  let active = false;
  let aim: SnipAim | undefined;
  /** The pointer over the jar, for when the jar moves under it. */
  let over: PointerEvent | undefined;
  let hold: { pointer: number; touch: boolean; x: number; y: number; at: number; lastX: number; lastY: number; before: Arrangement; again: boolean } | undefined;
  /** A quick tap showed what would fall here. */
  let waits: { x: number; y: number } | undefined;
  /** Seconds since the last cut. */
  let since = Infinity;
  let moved = false;

  const find = (event: PointerEvent, held: readonly [number, number] = [0, 0]): SnipAim | undefined => {
    for (const [right, down] of NEARBY) {
      const found = items.snipUnder(pick(event, [right + held[0], down + held[1]]));
      // The nearest thing hides what is behind it, also when it can't be cut.
      if (found) return found === "nothing" ? undefined : found;
    }
    return undefined;
  };
  const show = (next: SnipAim | undefined) => {
    if (next === aim) return;
    aim = next;
    view.light(aim);
    canvas.classList.toggle("snipping", aim !== undefined);
    moved = true;
  };

  const cut = () => {
    const item = aim && findItem(state, aim.id);
    if (!aim || !item) return;
    if (!calm()) view.drop(aim, (x, z) => soilHeight(state.soil, x, z));
    item.snips = withSnip(item.snips, aim.snip);
    since = 0;
    snipped();
    show(undefined);
    changed();
  };
  /** Keeps what a stroke did, as one step for Undo. */
  const finish = () => {
    const was = hold;
    hold = undefined;
    if (!was) return;
    const there = state.items.filter(({ id, snips }) => was.before.has(id) && was.before.get(id)!.snips !== snips);
    const change = arrangedChange(new Map(there.map(({ id }) => [id, was.before.get(id)!])), arrangementOf(there));
    if (change) record(change, "Snipped");
  };

  const setActive = (next: boolean) => {
    if (next === active) return;
    if (next) clear();
    finish();
    active = next;
    over = waits = undefined;
    show(undefined);
    bar.hidden = !next;
    moved = true;
  };
  bar.querySelector("button")!.addEventListener("click", () => setActive(false));

  const bite: Bite = { at: new THREE.Vector3(), forward: new THREE.Vector3(), radius: 0 };
  return {
    get active() {
      return active;
    },
    set active(next: boolean) {
      setActive(next);
    },
    get dragging() {
      return hold !== undefined;
    },
    /** Returns whether the press landed on something to cut and is now ours. */
    press(event: PointerEvent): boolean {
      if (!active) return false;
      const touch = event.pointerType === "touch";
      const again = touch && waits !== undefined && Math.hypot(event.clientX - waits.x, event.clientY - waits.y) < SAME_PX;
      if (!again) show(find(event));
      waits = undefined;
      if (!aim) return false;
      const { clientX: x, clientY: y } = event;
      hold = { pointer: event.pointerId, touch, x, y, at: event.timeStamp, lastX: x, lastY: y, before: arrangementOf(state.items), again };
      if (!touch) cut();
      return true;
    },
    move(event: PointerEvent) {
      over = event.pointerType === "touch" || event.target !== canvas ? undefined : event;
      if (!hold) return over && event.buttons === 0 ? show(find(event)) : undefined;
      if (event.pointerId !== hold.pointer) return;
      if (event.buttons === 0) return finish();
      const gone = Math.hypot(event.clientX - hold.x, event.clientY - hold.y);
      if (hold.touch) {
        // A finger looks for the place, and the cut is made where it lifts.
        if (gone < slopOf(event)) return;
        hold.again = false;
        return show(find(event, heldAbove(event, gone)));
      }
      if (Math.hypot(event.clientX - hold.lastX, event.clientY - hold.lastY) < EVERY_PX) return;
      [hold.lastX, hold.lastY] = [event.clientX, event.clientY];
      show(find(event));
      cut();
    },
    release(event: PointerEvent) {
      if (!hold || event.pointerId !== hold.pointer) return;
      if (event.type === "pointercancel") return this.cancel();
      if (hold.touch && aim) {
        if (hold.again || event.timeStamp - hold.at > SEEN_MS) cut();
        else waits = { x: hold.x, y: hold.y };
      }
      finish();
    },
    /** Ends a stroke where it is, so that Undo takes back this one and not the step before it. */
    settle: finish,
    /** What was begun was not meant. */
    cancel() {
      if (!hold) return;
      const { before } = hold;
      hold = undefined;
      for (const item of state.items) if (before.has(item.id)) item.snips = before.get(item.id)!.snips;
      show(undefined);
      changed();
    },
    /** Returns whether anything moves. */
    step(seconds: number, turning: boolean): boolean {
      if (active && taken()) setActive(false);
      // What lies under a pointer that rests is something else once the jar has turned or the plant has changed.
      if (active && over && !hold && (turning || (since < CLOSES && since + seconds >= CLOSES))) show(find(over));
      since += seconds;
      if (aim) {
        bite.at.copy(aim.at);
        bite.forward.copy(aim.forward);
        bite.radius = aim.radius;
      }
      const closing = since < CLOSES;
      const closed = closing ? Math.sin((Math.PI * since) / CLOSES) : 0;
      const was = moved;
      moved = false;
      return [shears.step(seconds, active && (aim || closing) ? bite : undefined, closed, camera, calm()), view.step(seconds), closing, was].includes(true);
    },
  };
}

export type Scissors = ReturnType<typeof createScissors>;
