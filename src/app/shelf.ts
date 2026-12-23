import type * as THREE from "three";
import { landscapeOf } from "../landscape";
import { ageOf, createPortraits } from "../render/portrait";
import { loadModels } from "../render/shape";
import { catchUp } from "../sim/growth";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { nameOfJar, renameJar } from "./names";
import type { Shelved } from "./storage";

interface Options {
  renderer: THREE.WebGLRenderer;
  current: JarState;
  /** The other jars. */
  shelf(): Shelved[];
  /** Opens another jar. The page loads again if that works. */
  take(at: number): void;
  startNew(): void;
  /** Called before it opens, to put everything down. */
  opening(): void;
  /** Called when it closes, because the pictures have dressed what all jars share. */
  closed(): void;
}

const ORDER_KEY = "terrarium.shelf";
const PICTURES = "terrarium-shelf-1";
/** A quiet moment between two pictures, in milliseconds, so that the page stays quick. */
const PAUSE = 60;

interface Place {
  state: JarState;
  /** Where it is in the list of other jars, or nothing for the one that is open. */
  at?: number;
}

/**
 * All the player's jars side by side. Each is a picture and not a scene, so
 * that twenty of them open at once. A picture is kept until its jar changes or
 * a day has passed, and is then taken again while the old one still shows.
 */
export function createShelf(options: Options) {
  const page = document.querySelector<HTMLElement>("#shelf")!;
  const list = document.querySelector<HTMLElement>("#shelf-jars")!;
  let open = false;
  /** Counts up each time it opens, so that work for an earlier time stops. */
  let visit = 0;
  let portraits: ReturnType<typeof createPortraits> | undefined;
  const addresses: string[] = [];

  /** Jars keep their places, and a new one comes last. */
  const inOrder = (places: Place[]): Place[] => {
    let order: unknown;
    try {
      order = JSON.parse(window.localStorage.getItem(ORDER_KEY) ?? "[]");
    } catch {
      order = [];
    }
    const known = Array.isArray(order) ? (order as number[]) : [];
    const rank = ({ state }: Place) => {
      const at = known.indexOf(state.seed);
      return at < 0 ? Infinity : at;
    };
    const sorted = places
      .map((place, i) => ({ place, rank: rank(place), i }))
      .sort((a, b) => (a.rank === b.rank ? a.i - b.i : a.rank - b.rank))
      .map(({ place }) => place);
    try {
      window.localStorage.setItem(ORDER_KEY, JSON.stringify([...new Set(sorted.map(({ state }) => state.seed))]));
    } catch {
      // They stand as they come then.
    }
    return sorted;
  };

  const showPicture = (image: HTMLImageElement, blob: Blob) => {
    const address = URL.createObjectURL(blob);
    addresses.push(address);
    image.src = address;
    image.classList.add("there");
  };

  const refresh = async (cards: readonly { place: Place; image: HTMLImageElement }[]) => {
    const mine = visit;
    const kept = "caches" in window ? await caches.open(PICTURES).catch(() => undefined) : undefined;
    const wanting: { place: Place; image: HTMLImageElement; key: string }[] = [];
    for (const { place, image } of cards) {
      const key = keyOf(place.state);
      const fresh = await kept?.match(key);
      const any = fresh ?? (await kept?.match(key, { ignoreSearch: true }));
      if (any) showPicture(image, await any.blob());
      if (!fresh) wanting.push({ place, image, key });
    }
    for (const { place, image, key } of wanting) {
      await loadModels(place.state.items.flatMap(({ model }) => model ?? []));
      await new Promise((done) => window.setTimeout(done, PAUSE));
      if (mine !== visit || !open) return;
      try {
        portraits ??= createPortraits(options.renderer);
        const picture = portraits.draw(place.state);
        const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/webp", 0.9));
        if (!blob || mine !== visit) continue;
        showPicture(image, blob);
        await kept?.delete(key, { ignoreSearch: true });
        await kept?.put(key, new Response(blob));
      } catch (error) {
        console.warn("A jar could not be drawn for the shelf", error);
      }
    }
  };

  const createPlace = (place: Place) => {
    const { state, at } = place;
    const label = landscapeOf(state.landscape).label;
    const card = document.createElement("div");
    card.className = "shelved";
    const button = document.createElement("button");
    button.type = "button";
    const image = document.createElement("img");
    image.alt = "";
    // As wide as its picture will be, so that nothing moves when it comes.
    image.style.aspectRatio = String((2 * (state.soil.vessel.half.x + 0.55)) / (state.soil.vessel.rim + 0.52));
    button.append(image);
    button.setAttribute("aria-label", `Open ${nameOfJar(state.seed) || label}`);
    if (at === undefined) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      if (at === undefined) return show(false);
      card.classList.add("taken");
      // It is lifted off the shelf before the page loads again.
      window.setTimeout(() => options.take(at), calm.matches ? 0 : 320);
    });
    const tag = document.createElement("div");
    tag.className = "tag";
    const name = document.createElement("input");
    name.type = "text";
    name.maxLength = 40;
    name.value = nameOfJar(state.seed);
    name.placeholder = label;
    name.setAttribute("aria-label", "Name of the jar");
    name.addEventListener("input", () => renameJar(state.seed, name.value));
    name.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "Escape") name.blur();
      event.stopPropagation();
    });
    const age = document.createElement("span");
    age.textContent = ageOf(state);
    tag.append(name, age);
    card.append(button, tag);
    return { card, image, place };
  };

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const show = (next: boolean) => {
    if (next === open) return;
    if (next) options.opening();
    open = next;
    visit += 1;
    page.hidden = !open;
    document.body.classList.toggle("shelving", open);
    if (!open) {
      portraits?.rest();
      portraits = undefined;
      list.replaceChildren();
      for (const address of addresses.splice(0)) URL.revokeObjectURL(address);
      options.closed();
      return;
    }
    const others = options.shelf().reverse().map(({ at, state }): Place => {
      catchUp(state, Date.now());
      return { at, state };
    });
    const cards = inOrder([...others, { state: options.current }]).map(createPlace);
    const empty = document.createElement("div");
    empty.className = "shelved empty";
    const start = document.createElement("button");
    start.type = "button";
    start.textContent = "A new jar";
    start.addEventListener("click", () => {
      show(false);
      options.startNew();
    });
    empty.append(start);
    list.replaceChildren(...cards.map(({ card }) => card), empty);
    list.querySelector<HTMLElement>("[aria-current]")?.focus();
    void refresh(cards);
  };

  document.querySelector("#shelf-close")!.addEventListener("click", () => show(false));
  return {
    get open() {
      return open;
    },
    toggle: () => show(!open),
    /** Returns whether the key was one of ours. While it is open, all of them are. */
    key({ key }: KeyboardEvent): boolean {
      if (key === "l" || (open && key === "Escape")) show(!open);
      return open || key === "l";
    },
  };
}

/** Changes whenever the jar would look different, and once a day because it grows. */
function keyOf(state: JarState): string {
  const still = { ...state, lastSeen: 0, nextId: 0, view: state.soil.vessel.view, items: state.items.map((item) => ({ ...item, age: 0 })) };
  const text = serialize(still);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  const day = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / 86_400_000);
  return `/shelf/${state.seed}?of=${hash}-${day}`;
}
