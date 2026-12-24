interface Held {
  pointer: number;
  /** The browser took the finger for scrolling. */
  scrolls: boolean;
  /** It has left the tray since, with the thing. */
  out: boolean;
  takeOut(): void;
}

/**
 * Lets a finger that began by scrolling the tray leave it with a thing after
 * all. Once a browser scrolls, it cancels the pointer and only goes on telling
 * where the finger touches, so from there on this says it as a pointer would.
 */
export function createSweepOut(tray: HTMLElement) {
  let held: Held | undefined;

  const say = (type: "pointermove" | "pointerup" | "pointercancel", { clientX, clientY }: Touch, pointerId: number) => {
    const on = document.elementFromPoint(clientX, clientY) ?? document.body;
    const moves = type === "pointermove";
    on.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId, pointerType: "touch", isPrimary: true, clientX, clientY, button: moves ? -1 : 0, buttons: moves ? 1 : 0 }),
    );
  };

  window.addEventListener("pointercancel", ({ pointerId, isTrusted }) => {
    if (isTrusted && held?.pointer === pointerId) held.scrolls = true;
  });
  window.addEventListener("pointerup", ({ pointerId }) => {
    if (held?.pointer === pointerId) held = undefined;
  });
  window.addEventListener(
    "touchmove",
    ({ touches }) => {
      const [touch] = touches;
      if (!held?.scrolls || !touch) return;
      const { pointer } = held;
      if (touches.length > 1) {
        if (held.out) say("pointercancel", touch, pointer);
        held = undefined;
        return;
      }
      if (!held.out) {
        if (touch.clientY >= tray.getBoundingClientRect().top) return;
        held.out = true;
        held.takeOut();
      }
      say("pointermove", touch, pointer);
    },
    { passive: true },
  );
  for (const [end, type] of [["touchend", "pointerup"], ["touchcancel", "pointercancel"]] as const) {
    window.addEventListener(end, ({ changedTouches }) => {
      if (!held?.scrolls) return;
      const { out, pointer } = held;
      held = undefined;
      if (out) say(type, changedTouches[0]!, pointer);
    });
  }

  return {
    /** A finger came down on something in the tray. `takeOut` is called if it leaves with it after scrolling. */
    begin({ pointerId, pointerType }: PointerEvent, takeOut: () => void): void {
      held = pointerType === "touch" ? { pointer: pointerId, scrolls: false, out: false, takeOut } : undefined;
    },
  };
}
