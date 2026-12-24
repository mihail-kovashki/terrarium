import type * as THREE from "three";
import { FIRST_LANDSCAPE, landscapeOf, LANDSCAPES } from "../landscape";
import { loadGlass } from "../render/glass";
import { createPortraits, SCALE } from "../render/portrait";
import { loadModels } from "../render/shape";
import { catchUp } from "../sim/growth";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { ageOf } from "./age";
import { nameOfJar, renameJar } from "./names";
import type { Shelved } from "./storage";
import { keep, readKeptJson } from "./kept";
import { askCalm } from "../render/calm";

interface Options {
  renderer: THREE.WebGLRenderer;
  current: JarState;
  /** The other jars. */
  shelf(): Shelved[];
  /** Opens another jar. The page loads again if that works, and otherwise it says why not. */
  take(at: number): string | undefined;
  startNew(): void;
  /** Called before it opens, to put everything down. */
  opening(): void;
  /** Called when it closes, because the pictures have dressed what all jars share. */
  closed(): void;
}

const ORDER_KEY = "terrarium.shelf";
const PICTURES = "terrarium-shelf-3";
/** Some of these show the dew of another jar. */
const OLD_PICTURES = "terrarium-shelf-2";
/** A quiet moment between two pictures, in milliseconds, so that the page stays quick. */
const PAUSE = 60;
/** Pixels to a unit on the page. The tallest vessel just fits under the next board, and all have the same scale. */
const UNIT = 80;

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
  const message = document.querySelector<HTMLElement>("#shelf-message")!;
  const addresses: string[] = [];

  /** Jars keep their places, and a new one comes last. */
  const inOrder = (places: Place[]): Place[] => {
    const order = readKeptJson(ORDER_KEY);
    const known = Array.isArray(order) ? (order as number[]) : [];
    const rank = ({ state }: Place) => {
      const at = known.indexOf(state.seed);
      return at < 0 ? Infinity : at;
    };
    const sorted = places
      .map((place, i) => ({ place, rank: rank(place), i }))
      .sort((a, b) => (a.rank === b.rank ? a.i - b.i : a.rank - b.rank))
      .map(({ place }) => place);
    keep(ORDER_KEY, JSON.stringify([...new Set(sorted.map(({ state }) => state.seed))]));
    return sorted;
  };

  /** Stands in for a jar that could not be drawn. It opens like any other. */
  const showLandscape = (image: HTMLImageElement, landscape: string) => {
    if (image.classList.contains("there")) return;
    image.src = `landscapes/${LANDSCAPES.has(landscape) ? landscape : FIRST_LANDSCAPE}.webp`;
    image.classList.add("there", "stand-in");
  };

  const showPicture = (image: HTMLImageElement, blob: Blob) => {
    const address = URL.createObjectURL(blob);
    addresses.push(address);
    image.style.aspectRatio = "";
    image.addEventListener("load", () => void (image.style.height = `${(image.naturalHeight / SCALE) * UNIT}px`), { once: true });
    image.src = address;
    image.classList.remove("stand-in");
    image.classList.add("there");
  };

  const refresh = async (cards: readonly { place: Place; image: HTMLImageElement }[]) => {
    const mine = visit;
    let kept = "caches" in window ? await caches.open(PICTURES).catch(() => undefined) : undefined;
    if (kept) void caches.delete(OLD_PICTURES).catch(() => undefined);
    const wanting: { place: Place; image: HTMLImageElement; key: string }[] = [];
    for (const { place, image } of cards) {
      const key = keyOf(place.state);
      let fresh: Response | undefined;
      try {
        fresh = await kept?.match(key);
        const any = fresh ?? (await kept?.match(key, { ignoreSearch: true }));
        if (any) showPicture(image, await any.blob());
      } catch {
        // Every picture is taken anew then.
        kept = undefined;
      }
      if (!fresh) wanting.push({ place, image, key });
    }
    // Those in sight come first.
    const middle = window.innerHeight / 2;
    const far = (image: HTMLImageElement) => Math.abs(image.getBoundingClientRect().top + image.clientHeight / 2 - middle);
    wanting.sort((a, b) => far(a.image) - far(b.image));
    for (const { place, image, key } of wanting) {
      await Promise.all([loadModels(place.state.items.flatMap(({ model }) => model ?? [])), loadGlass(place.state.soil.vessel)]);
      await new Promise((done) => window.setTimeout(done, PAUSE));
      if (mine !== visit || !open) return;
      try {
        portraits ??= createPortraits(options.renderer);
        const picture = await portraits.draw(place.state, () => mine === visit && open);
        if (!picture) return;
        const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/webp", 0.9));
        if (mine !== visit) return;
        if (!blob) throw new Error("the picture is empty");
        showPicture(image, blob);
        await kept?.put(key, new Response(blob)).catch(() => undefined);
      } catch (error) {
        console.warn("A jar could not be drawn for the shelf", error);
        showLandscape(image, place.state.landscape);
      }
    }
    // Pictures of how jars used to look are no longer needed.
    const current = new Set(cards.map(({ place }) => new URL(keyOf(place.state), window.location.href).href));
    for (const { url } of (await kept?.keys().catch(() => [])) ?? []) {
      if (!current.has(url)) await kept?.delete(url).catch(() => undefined);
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
    // About as large as its picture will be, so that little moves when it comes.
    const { half, rim } = state.soil.vessel;
    image.style.height = `${(rim + 0.42) * UNIT}px`;
    image.style.aspectRatio = String((2 * (half.x + 0.5)) / (rim + 0.42));
    button.append(image);
    button.setAttribute("aria-label", `Open ${nameOfJar(state.seed) || label}`);
    if (at === undefined) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      if (at === undefined) return show(false);
      card.classList.add("taken");
      // It is lifted off the shelf before the page loads again.
      window.setTimeout(() => {
        const refused = options.take(at);
        if (refused === undefined) return;
        card.classList.remove("taken");
        message.textContent = refused;
      }, calm.matches ? 0 : 320);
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
    age.textContent = state.aside ? `${ageOf(state)}, as you had it` : ageOf(state);
    tag.append(name, age);
    card.append(button, tag);
    return { card, image, place };
  };

  const calm = askCalm();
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
    message.textContent = "";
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
  /** Opens it, and says whether that worked. */
  const see = (): boolean => {
    try {
      show(true);
      return true;
    } catch (error) {
      console.warn("The shelf could not be shown", error);
      // Nothing here may rely on what has just failed.
      open = false;
      visit += 1;
      page.hidden = true;
      document.body.classList.remove("shelving");
      options.closed();
      return false;
    }
  };

  return {
    see,
    get open() {
      return open;
    },
    /** Returns whether the key was one of ours. While it is open, all of them are. */
    key({ key }: KeyboardEvent): boolean {
      if (open && (key === "l" || key === "Escape")) show(false);
      else if (key === "l") see();
      else return open;
      return true;
    },
  };
}

/** Changes whenever the jar would look different, and once a day because it grows. */
function keyOf(state: JarState): string {
  const still = { ...state, age: 0, finds: [], livedTo: 0, pages: [], words: "", lastSeen: 0, nextId: 0, view: state.soil.vessel.view, items: state.items.map((item) => ({ ...item, age: 0 })) };
  const text = serialize(still);
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  const day = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / 86_400_000);
  return `/shelf/${state.seed}?of=${hash}-${day}`;
}
