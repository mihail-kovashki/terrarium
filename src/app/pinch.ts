/** What Safari calls a pinch. No standard has it, so TypeScript doesn't know it. */
interface PinchEvent extends UIEvent {
  /** How far the fingers are apart, compared to where they began. */
  readonly scale: number;
  readonly clientX: number;
  readonly clientY: number;
}

/**
 * Pinching on a trackpad. Other browsers report it as a turn of the wheel with
 * Ctrl held. Safari has events of its own for it and would zoom the whole page,
 * so here it becomes the same turn of the wheel.
 */
export function pinchLikeOthers(canvas: HTMLCanvasElement, touching: () => boolean): void {
  let before = 1;
  canvas.addEventListener("gesturestart", (event) => {
    event.preventDefault();
    before = 1;
  });
  canvas.addEventListener("gesturechange", (event) => {
    event.preventDefault();
    // Fingers on the glass of a phone send these too, and are dealt with as fingers.
    if (touching()) return;
    const { scale, clientX, clientY } = event as PinchEvent;
    const deltaY = wheelOfPinch(before, scale);
    before = scale;
    canvas.dispatchEvent(new WheelEvent("wheel", { deltaY, ctrlKey: true, clientX, clientY, bubbles: true, cancelable: true }));
  });
}

/** How far the wheel turns when a pinch goes from one scale to the next. Apart is negative, which comes closer. */
export const wheelOfPinch = (before: number, scale: number): number => -100 * Math.log(scale / before);
