import { familiesOf, FOR_THIS_PLACE, groupsOf, inFamily, inGroup, matching } from "./catalogue";
import { groupSheet } from "./sheets";
import { showSmall } from "./smallPictures";
import type { Offer, Offers } from "./offers";
import { createSweepOut } from "./sweepOut";
import { isTabbing } from "./focusTrail";

/** So many things that were taken from the catalogue stay in the bar. */
export const LATEST = 3;

/** The things taken last, newest first. What lies in the bar already stays where it is. */
export const withLatest = (latest: readonly Offer[], taken: Offer, inBar: readonly Offer[]): readonly Offer[] =>
  inBar.includes(taken) || latest.includes(taken) ? latest : [taken, ...latest].slice(0, LATEST);

interface Options {
  carrying(): Offer | undefined;
  /** Takes something in hand, to be put down with the pointer. */
  take(offer: Offer): void;
  /** Puts the hand down again without placing anything. */
  letGo(): void;
  /** Puts something straight into the jar, for when there is no pointer. */
  drop(offer: Offer): void;
  /** Fetches what something is drawn with. Quick when it is here already. */
  fetch(offer: Offer): Promise<void>;
  /** Whether it lies on the bench, with pictures and with families in place of groups. */
  benched: boolean;
}

/** The buttons for things to put in the jar, and the catalogue with everything there is. */
export function createItemBar({ carrying, take, letGo, drop, fetch, benched }: Options) {
  const first = document.querySelector<HTMLElement>("#items")!;
  const panel = document.querySelector<HTMLElement>("#catalogue")!;
  const tiles = panel.querySelector<HTMLElement>("#tiles")!;
  const groups = panel.querySelector<HTMLElement>("#groups")!;
  const search = panel.querySelector<HTMLInputElement>("#search")!;
  const none = panel.querySelector<HTMLElement>("#none")!;
  const more = document.querySelector<HTMLButtonElement>("#more")!;
  /** What is in the bar has a tile in the catalogue as well. */
  let buttons: { offer: Offer; button: HTMLButtonElement }[] = [];
  const tileOf = new Map<Offer, HTMLButtonElement>();
  /** What was last asked for, while its models are still on their way. */
  let wanted: Offer | undefined;
  let everything: readonly Offer[] = [];
  let inBar: readonly Offer[] = [];
  let nearest: readonly string[] = [];
  /** What was taken from the catalogue last, to have more of it at hand. */
  let latest: readonly Offer[] = [];
  const inFront = new Map<Offer, HTMLButtonElement>();
  const sweep = createSweepOut(first);
  let all: Offers = { first: [], more: [], nearest: [] };
  let group: string | undefined;

  /** Does something with an offer as soon as it can be drawn, unless something else was chosen meanwhile. */
  const once = async (offer: Offer, button: HTMLButtonElement, act: (offer: Offer) => void) => {
    wanted = offer;
    button.setAttribute("aria-busy", "true");
    await fetch(offer);
    button.removeAttribute("aria-busy");
    if (wanted !== offer) return;
    wanted = undefined;
    // Out of the way, because it covers most of the jar.
    show(false);
    act(offer);
  };

  /** Takes something in hand and shows it in the bar, also when it came from the catalogue. */
  const takeUp = (offer: Offer) => {
    if (benched) {
      latest = withLatest(latest, offer, inBar);
      fillBar();
    }
    take(offer);
    if (benched) buttons.find((one) => one.offer === offer && first.contains(one.button))?.button.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  /** Puts the latest things in front of those that always lie in the bar. */
  const fillBar = () => {
    for (const [offer, button] of inFront) {
      if (latest.includes(offer)) continue;
      inFront.delete(offer);
      button.remove();
      buttons = buttons.filter((one) => one.button !== button);
    }
    for (const offer of [...latest].reverse()) {
      if (inFront.has(offer)) continue;
      const button = addPictured(offer);
      inFront.set(offer, button);
      first.prepend(button);
    }
  };

  const add = (offer: Offer) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "item";
    button.textContent = offer.label;
    button.title = "Drag into the jar, or click and then click in the jar";
    // Pointing at something is a good hint that it will be wanted.
    button.addEventListener("pointerenter", () => void fetch(offer));
    button.addEventListener("pointerdown", (event) => {
      // Touch would otherwise keep sending the finger's movement to what it came down on: the button, or its picture.
      (event.target as Element).releasePointerCapture(event.pointerId);
      const again = carrying() === offer;
      wanted = undefined;
      letGo();
      if (!again) void once(offer, button, takeUp);
      if (first.contains(button)) sweep.begin(event, () => void once(offer, button, take));
    });
    button.addEventListener("click", (event) => {
      // A click made from the keyboard has no pointer to carry the item with.
      if (event.detail === 0) void once(offer, button, drop);
    });
    buttons.push({ offer, button });
    return button;
  };

  /** In the catalogue its picture comes with those beside it. On the bench there are only a few, and they come alone. */
  const addPictured = (offer: Offer, sheet?: string) => {
    const button = add(offer);
    const picture = document.createElement("img");
    picture.alt = "";
    picture.loading = "lazy";
    if (sheet) showSmall(picture, "thumbs", offer.name, sheet);
    else picture.src = `thumbs/${offer.name}.webp`;
    picture.draggable = false;
    picture.addEventListener("error", () => picture.classList.add("missing"));
    button.prepend(picture);
    return button;
  };

  const list = () => {
    const typed = search.value.trim();
    // A search looks everywhere, because nobody knows which group something is in.
    if (typed) group = undefined;
    else if (benched) group ??= FOR_THIS_PLACE;
    const found = matching(benched && group !== undefined ? inFamily(all, group) : inGroup(everything, group, nearest), typed);
    tiles.replaceChildren(...found.map((offer) => tileOf.get(offer)!));
    tiles.scrollTop = 0;
    none.hidden = found.length > 0;
    for (const tab of groups.children) {
      tab.setAttribute("aria-pressed", String((tab as HTMLElement).dataset.group === (group ?? "")));
    }
  };

  const addGroup = (name: string | undefined, label: string) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.dataset.group = name ?? "";
    tab.textContent = label;
    tab.addEventListener("click", () => {
      group = name;
      search.value = "";
      list();
    });
    return tab;
  };

  const show = (open: boolean) => {
    panel.hidden = !open;
    more.setAttribute("aria-expanded", String(open));
  };
  show(false);
  more.addEventListener("click", () => {
    show(!!panel.hidden);
    // The way there with Tab would lead past everything else on the bar.
    if (!panel.hidden && isTabbing()) search.focus({ preventScroll: true });
  });
  search.addEventListener("input", list);
  // Letters typed here are not the game's shortcuts. Escape still closes the catalogue.
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") event.stopPropagation();
  });
  // The finger scrolls, and what is still on its way was not meant.
  window.addEventListener("pointercancel", () => void (wanted = undefined));
  // It closes once the player turns to something else.
  window.addEventListener(
    "pointerdown",
    ({ target }) => {
      if (!(target instanceof Node && (panel.contains(target) || more.contains(target)))) show(false);
    },
    { capture: true },
  );

  return {
    offer(offers: Offers) {
      buttons = [];
      all = offers;
      tileOf.clear();
      ({ first: inBar, nearest } = offers);
      everything = [...offers.first, ...offers.more];
      first.replaceChildren(...offers.first.map((offer) => (benched ? addPictured(offer) : add(offer))));
      // Another landscape has offers of its own for the same things.
      latest = latest.flatMap(({ name }) => everything.find((offer) => offer.name === name && !inBar.includes(offer)) ?? []);
      inFront.clear();
      fillBar();
      for (const offer of everything) tileOf.set(offer, addPictured(offer, groupSheet(offer.group)));
      const names = benched ? familiesOf(everything) : groupsOf(everything, nearest);
      if (group !== undefined && !names.includes(group)) group = undefined;
      groups.replaceChildren(
        ...(benched ? [] : [addGroup(undefined, "All")]),
        ...names.map((name) => addGroup(name, name[0]!.toUpperCase() + name.slice(1))),
      );
      list();
    },
    close: () => show(false),
    refresh() {
      const held = carrying();
      for (const { offer, button } of buttons) button.setAttribute("aria-pressed", String(offer === held));
      // The catalogue may be closed by now, so its button shows that something from it is in hand.
      more.classList.toggle("holding", held !== undefined && !inBar.includes(held) && !inFront.has(held));
    },
  };
}
