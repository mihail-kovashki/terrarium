import type { Offer } from "./offers";

interface Options {
  offers: { first: readonly Offer[]; more: readonly Offer[] };
  carrying(): Offer | undefined;
  /** Takes something in hand, to be put down with the pointer. */
  take(offer: Offer): void;
  /** Puts the hand down again without placing anything. */
  letGo(): void;
  /** Puts something straight into the jar, for when there is no pointer. */
  drop(offer: Offer): void;
}

/** The buttons for things to put in the jar, and the panel with the rest of them. */
export function createItemBar({ offers, carrying, take, letGo, drop }: Options) {
  const first = document.querySelector<HTMLElement>("#items")!;
  const panel = document.querySelector<HTMLElement>("#more-items")!;
  const more = document.querySelector<HTMLButtonElement>("#more")!;
  const buttons = new Map<Offer, HTMLButtonElement>();

  const add = (offer: Offer, label: string) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.textContent = label;
    button.title = "Drag into the jar, or click and then click in the jar";
    button.addEventListener("pointerdown", (event) => {
      // Touch would otherwise keep sending the finger's movement to the button.
      button.releasePointerCapture(event.pointerId);
      const again = carrying() === offer;
      letGo();
      if (!again) take(offer);
    });
    button.addEventListener("click", (event) => {
      // A click made from the keyboard has no pointer to carry the item with.
      if (event.detail === 0) drop(offer);
    });
    buttons.set(offer, button);
    return button;
  };
  first.replaceChildren(...offers.first.map((offer) => add(offer, offer.label)));
  panel.replaceChildren(...offers.more.map((offer) => add(offer, offer.fullLabel)));

  const show = (open: boolean) => {
    panel.hidden = !open;
    more.setAttribute("aria-expanded", String(open));
  };
  show(false);
  more.addEventListener("click", () => show(!!panel.hidden));
  // It closes once the player turns to something else, or has dragged something out of it.
  for (const type of ["pointerdown", "pointerup"] as const) {
    window.addEventListener(
      type,
      ({ target }) => {
        if (!(target instanceof Node && (panel.contains(target) || more.contains(target)))) show(false);
      },
      { capture: true },
    );
  }

  return {
    close: () => show(false),
    refresh() {
      const held = carrying();
      for (const [offer, button] of buttons) button.setAttribute("aria-pressed", String(offer === held));
      // The panel may be closed by now, so its button shows that something from it is in hand.
      more.classList.toggle("holding", held !== undefined && offers.more.includes(held));
    },
    /** Until its models are here, something can't be taken. */
    setReady(offer: Offer, ready: boolean) {
      const button = buttons.get(offer);
      if (button) button.disabled = !ready;
    },
  };
}
