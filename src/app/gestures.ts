import type { OrbitCamera } from "../render/camera";
import { pinchLikeOthers } from "./pinch";

const TURN_PER_PIXEL = 0.006;

interface Options {
  canvas: HTMLCanvasElement;
  orbit: OrbitCamera;
  /** Called when a second finger comes down. What the first one began was not meant. */
  interrupt(): void;
}

/** Two fingers turn the jar by moving together, and zoom by moving apart. One finger is left to everything else. */
export function createGestures({ canvas, orbit, interrupt }: Options) {
  const fingers = new Map<number, { x: number; y: number }>();
  let active = false;

  const spread = () => {
    const [a, b] = [...fingers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(Math.hypot(a.x - b.x, a.y - b.y), 20) };
  };

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch") return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size < 2) return;
      if (!active) interrupt();
      active = true;
      orbit.controls.enabled = false;
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      if (!active || fingers.size !== 2) {
        Object.assign(finger, { x: event.clientX, y: event.clientY });
        return;
      }
      const before = spread();
      Object.assign(finger, { x: event.clientX, y: event.clientY });
      const after = spread();
      orbit.nudge((before.x - after.x) * TURN_PER_PIXEL, (before.y - after.y) * TURN_PER_PIXEL, before.apart / after.apart);
    },
    { capture: true },
  );
  for (const end of ["pointerup", "pointercancel"] as const) {
    window.addEventListener(end, (event) => {
      fingers.delete(event.pointerId);
      // The last finger to go up is not a tap, which would put down what is in hand.
      if (active) event.stopImmediatePropagation();
      // Until every finger is up, the one that is left does nothing, or the jar would jump.
      if (fingers.size > 0 || !active) return;
      active = false;
      orbit.controls.enabled = true;
    });
  }

  pinchLikeOthers(canvas, () => fingers.size > 0);

  return {
    get active() {
      return active;
    },
  };
}
