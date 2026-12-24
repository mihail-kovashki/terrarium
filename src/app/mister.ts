import * as THREE from "three";
import { createGlassShape } from "../render/glass";
import type { ItemsView } from "../render/items";
import { createSpray } from "../render/spray";
import type { Dew } from "../sim/dew";
import { alongWall, isWall } from "../sim/wall";
import type { Vessel } from "../sim/vessel";
import { heldAbove, type Picker } from "./pointer";

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  vessel: Vessel;
  items: ItemsView;
  dew: Dew;
  pick: Picker;
  /** Wets what stands around a place. */
  wet(place: THREE.Vector3, seconds: number): void;
  /** Called while it sprays, for the sound. */
  sprays(): void;
  /** Called with how far a finger went over the glass. */
  wiped(distance: number): void;
}

/** A finger on the glass clears about this much. */
const FINGER = 0.055;

/**
 * Sprays the leaves where the pointer is on something that stands in the jar,
 * and the glass anywhere else. With Wipe or Shift, a finger wipes the glass clear.
 */
export function createMister({ canvas, camera, vessel, items, dew, pick, wet, sprays, wiped }: Options) {
  const button = document.querySelector<HTMLButtonElement>("#mist")!;
  const sprayButton = document.querySelector<HTMLButtonElement>("#spray")!;
  const wipeButton = document.querySelector<HTMLButtonElement>("#wipe")!;
  const spray = createSpray();
  const nozzle = new THREE.Vector3();
  let active = false;
  let wiping = false;
  const wipes = ({ shiftKey }: PointerEvent) => wiping || shiftKey;
  /** Where a bottle that is seen lets it out. Without one it comes from beside the eye. */
  let spout: THREE.Vector3 | undefined;
  /** The pointer over the jar, pressed or not. */
  let over: PointerEvent | undefined;
  let held: { pointer: number; event: PointerEvent; wipes: boolean; last?: { along: number; y: number } } | undefined;

  const glass = createGlassShape(vessel);
  let found: { event: PointerEvent; from: THREE.Matrix4; wall: THREE.Vector3 | undefined; item: THREE.Vector3 | undefined } | undefined;
  /** What is under the pointer. Worked out again only once the pointer or the camera has moved. */
  const find = (event: PointerEvent) => {
    if (found?.event === event && found.from.equals(camera.matrixWorld)) return found;
    // The bottle wets what is above a finger, and a finger that wipes does so where it is.
    const ray = pick(event, wipes(event) ? undefined : heldAbove(event));
    const wall = ray.intersectObject(glass).find(({ point: { x, y, z } }) => isWall(vessel, x, y, z))?.point;
    return (found = { event, from: camera.matrixWorld.clone(), wall, item: items.pick(ray)?.point });
  };

  const wipe = (event: PointerEvent) => {
    const { wall } = find(event);
    if (!held || !wall) return;
    const to = { along: alongWall(vessel, wall.x, wall.z), y: wall.y };
    const from = held.last ?? to;
    // The short way around, in steps that leave no gaps.
    const way = ((to.along - from.along + 1.5) % 1) - 0.5;
    const steps = Math.ceil(Math.max(Math.abs(way) * 250, Math.abs(to.y - from.y) * 40, 1));
    for (let i = 1; i <= steps; i++) dew.wipe((from.along + (way * i) / steps + 1) % 1, from.y + ((to.y - from.y) * i) / steps, FINGER);
    held.last = to;
    wiped(Math.hypot(way * 2 * Math.PI * vessel.innerRadius, to.y - from.y));
  };

  const setWiping = (next: boolean) => {
    wiping = next;
    held = undefined;
    sprayButton.setAttribute("aria-pressed", String(!next));
    wipeButton.setAttribute("aria-pressed", String(next));
  };
  sprayButton.addEventListener("click", () => setWiping(false));
  wipeButton.addEventListener("click", () => setWiping(true));

  return {
    points: spray.points,
    get active() {
      return active;
    },
    set active(next: boolean) {
      active = next;
      // The mister comes to hand ready to spray.
      setWiping(false);
      held = over = undefined;
      button.setAttribute("aria-pressed", String(next));
      canvas.classList.toggle("misting", next);
    },
    set spout(from: THREE.Vector3) {
      spout = from;
    },
    /** What the bottle is pointed at, or undefined while it is not over the jar or a finger is wiping. */
    get aim(): { place: THREE.Vector3; wall: THREE.Vector3 | undefined; sprays: boolean } | undefined {
      const event = held?.event ?? over;
      if (!active || !event || wipes(event) || held?.wipes) return undefined;
      const { wall, item } = find(event);
      const place = item ?? wall;
      return place && { place, wall, sprays: held !== undefined };
    },
    /** Whether a press is under way that has not been let go. */
    get dragging() {
      return held !== undefined;
    },
    /** Returns whether the press landed on the jar and is now ours. */
    press(event: PointerEvent): boolean {
      if (!active) return false;
      const { wall, item } = find(event);
      if (!wall && !item) return false;
      held = { pointer: event.pointerId, event, wipes: wipes(event) };
      if (held.wipes) wipe(event);
      return true;
    },
    move(event: PointerEvent) {
      // A finger points at nothing once it is lifted.
      over = event.pointerType === "touch" || event.target !== canvas ? undefined : event;
      if (!held || event.pointerId !== held.pointer) return;
      if (event.buttons === 0) return void (held = undefined);
      held.event = event;
      if (held.wipes) wipe(event);
    },
    release(event: PointerEvent) {
      if (event.pointerId === held?.pointer) held = undefined;
    },
    /** One puff in the middle of what is showing, for the keyboard. */
    puff() {
      const { left, top, width, height } = canvas.getBoundingClientRect();
      const event = new PointerEvent("pointermove", { clientX: left + width / 2, clientY: top + height / 2 });
      held = { pointer: -1, event, wipes: false };
      this.step(0.25);
      held = undefined;
    },
    /** Sprays on while it is held, and returns whether anything moves. */
    step(seconds: number): boolean {
      if (held && !held.wipes) {
        const { wall, item } = find(held.event);
        const place = item ?? wall;
        if (place) {
          sprays();
          // From beside the eye of whoever holds it.
          nozzle.copy(camera.position).sub(place).setLength(0.75).add(place);
          nozzle.y += 0.12;
          spray.puff(spout ?? nozzle, place, seconds);
          if (item) wet(item, seconds);
          else dew.spray(alongWall(vessel, place.x, place.z), place.y, seconds * 2.4);
        }
      }
      return spray.step(seconds) || held !== undefined;
    },
  };
}

export type Mister = ReturnType<typeof createMister>;
