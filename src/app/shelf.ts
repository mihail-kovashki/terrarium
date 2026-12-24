import type * as THREE from "three";
import { FIRST_LANDSCAPE, landscapeOf, LANDSCAPES } from "../landscape";
import { loadGlass } from "../render/glass";
import { createPortraits, SCALE } from "../render/portrait";
import { loadModels } from "../render/shape";
import type { createTreePortraits } from "../bonsai/portrait";
import type { Bonsai } from "../sim/bonsai/keep";
import { TREE_KINDS, type TreeKind } from "../sim/bonsai/kinds";
import { catchUp, DAY_MS } from "../sim/growth";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { ageOf } from "./age";
import { nameOfJar, renameJar } from "./names";
import type { Shelved } from "./storage";
import { keep, readKeptJson } from "./kept";
import { askCalm } from "../render/calm";
import { rememberedSeason } from "./seasonControl";
import { allTrees } from "./trees";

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
  /** Whether trees in trays stand between the jars, and new ones begin here. */
  hasTrees: boolean;
}

const ORDER_KEY = "terrarium.shelf";
const PICTURES = "terrarium-shelf-3";
/** Some of these show the dew of another jar. */
const OLD_PICTURES = "terrarium-shelf-2";
/** A quiet moment between two pictures, in milliseconds, so that the page stays quick. */
const PAUSE = 60;
/** Pixels to a unit on the page. The tallest vessel just fits under the next board, and all have the same scale. */
const UNIT = 80;

/** Whatever stands on the shelf: a jar, or a tree in its tray. */
interface Place {
  /** What its name and its place go by. */
  id: number;
  /** What it is called without a name of its own. */
  label: string;
  age: string;
  /** Says what the name is for. */
  names: string;
  /** Nearly how large its picture will be, in units. */
  size: { wide: number; high: number };
  /** Changes whenever it would look different. */
  key: string;
  /** The jar behind the shelf. */
  isOpen: boolean;
  /** Opens it, or says why not. */
  open(): string | undefined;
  /** Gives nothing once it is no longer wanted. */
  draw(wanted: () => boolean): Promise<HTMLCanvasElement | undefined>;
  /** The address of a picture for when it could not be drawn. */
  standIn?: string;
}

/**
 * All the player's jars side by side, and their trees between them. Each is a picture and not a scene, so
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
  let treePortraits: ReturnType<typeof createTreePortraits> | undefined;
  const message = document.querySelector<HTMLElement>("#shelf-message")!;
  const addresses: string[] = [];

  /** Jars keep their places, and a new one comes last. */
  const inOrder = (places: Place[]): Place[] => {
    const order = readKeptJson(ORDER_KEY);
    const known = Array.isArray(order) ? (order as number[]) : [];
    const rank = ({ id }: Place) => {
      const at = known.indexOf(id);
      return at < 0 ? Infinity : at;
    };
    const sorted = places
      .map((place, i) => ({ place, rank: rank(place), i }))
      .sort((a, b) => (a.rank === b.rank ? a.i - b.i : a.rank - b.rank))
      .map(({ place }) => place);
    keep(ORDER_KEY, JSON.stringify([...new Set(sorted.map(({ id }) => id))]));
    return sorted;
  };

  /** Stands in for a jar that could not be drawn. It opens like any other. */
  const showStandIn = (image: HTMLImageElement, address: string | undefined) => {
    if (image.classList.contains("there") || !address) return;
    image.src = address;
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
      const { key } = place;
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
      await new Promise((done) => window.setTimeout(done, PAUSE));
      if (mine !== visit || !open) return;
      try {
        const picture = await place.draw(() => mine === visit && open);
        if (!picture) return;
        const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/webp", 0.9));
        if (mine !== visit) return;
        if (!blob) throw new Error("the picture is empty");
        showPicture(image, blob);
        await kept?.put(key, new Response(blob)).catch(() => undefined);
      } catch (error) {
        console.warn("Something could not be drawn for the shelf", error);
        showStandIn(image, place.standIn);
      }
    }
    // Pictures of how jars used to look are no longer needed.
    const current = new Set(cards.map(({ place }) => new URL(place.key, window.location.href).href));
    for (const { url } of (await kept?.keys().catch(() => [])) ?? []) {
      if (!current.has(url)) await kept?.delete(url).catch(() => undefined);
    }
  };

  /** `at` is where it is in the list of other jars, or nothing for the one that is open. */
  const placeOfJar = (state: JarState, at?: number): Place => {
    const { half, rim } = state.soil.vessel;
    return {
      id: state.seed,
      label: landscapeOf(state.landscape).label,
      age: state.aside ? `${ageOf(state)}, as you had it` : ageOf(state),
      names: "Name of the jar",
      size: { wide: 2 * (half.x + 0.5), high: rim + 0.42 },
      key: keyOf(state),
      isOpen: at === undefined,
      open: () => (at === undefined ? undefined : options.take(at)),
      async draw(wanted) {
        await Promise.all([loadModels(state.items.flatMap(({ model }) => model ?? [])), loadGlass(state.soil.vessel)]);
        if (!wanted()) return undefined;
        portraits ??= createPortraits(options.renderer);
        return portraits.draw(state, wanted);
      },
      standIn: `landscapes/${LANDSCAPES.has(state.landscape) ? state.landscape : FIRST_LANDSCAPE}.webp`,
    };
  };
  const placeOfTree = (tree: Bonsai): Place => ({
    id: tree.id,
    label: TREES[tree.kind],
    age: treeAge(tree),
    names: "Name of the tree",
    size: { wide: 1.6, high: 2 },
    key: `/shelf/tree-${tree.id}?of=${hashOf(JSON.stringify([tree.kind, tree.seed, tree.deeds, rememberedSeason(() => window.localStorage, tree.id)]))}-${Math.floor(tree.age / DAY_MS)}`,
    isOpen: false,
    open: () => void goToTree(`tree=${tree.id}`),
    async draw(wanted) {
      // Only whoever has a tree needs what draws one.
      treePortraits ??= import("../bonsai/portrait").then(({ createTreePortraits }) => createTreePortraits(options.renderer));
      const drawing = await treePortraits;
      return wanted() ? drawing.draw(tree, wanted, SCALE) : undefined;
    },
  });

  const createPlace = (place: Place) => {
    const { id, label, size, isOpen } = place;
    const card = document.createElement("div");
    card.className = "shelved";
    card.dataset.id = String(id);
    const button = document.createElement("button");
    button.type = "button";
    const image = document.createElement("img");
    image.alt = "";
    // About as large as its picture will be, so that little moves when it comes.
    image.style.height = `${size.high * UNIT}px`;
    image.style.aspectRatio = String(size.wide / size.high);
    button.append(image);
    button.setAttribute("aria-label", `Open ${nameOfJar(id) || label}`);
    if (isOpen) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => {
      if (isOpen) return show(false);
      card.classList.add("taken");
      // It is lifted off the shelf before the page loads again.
      window.setTimeout(() => {
        const refused = place.open();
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
    name.value = nameOfJar(id);
    name.placeholder = label;
    name.setAttribute("aria-label", place.names);
    name.addEventListener("input", () => renameJar(id, name.value));
    name.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "Escape") name.blur();
      event.stopPropagation();
    });
    const age = document.createElement("span");
    age.textContent = place.age;
    tag.append(name, age);
    card.append(button, tag);
    return { card, image, place };
  };

  /** A free place, where something new can begin. */
  const createFree = (words: string, begin: (place: HTMLElement) => void) => {
    const place = document.createElement("div");
    place.className = "shelved empty";
    const start = document.createElement("button");
    start.type = "button";
    start.textContent = words;
    start.addEventListener("click", () => begin(place));
    place.append(start);
    return place;
  };
  /** The first tree is the same for everybody. After that, there is a choice. */
  const chooseTree = (place: HTMLElement) => {
    const group = document.createElement("div");
    group.className = "tree-kinds";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "A new tree");
    const kinds = TREE_KINDS.map((kind) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = TREES[kind];
      const says = document.createElement("small");
      says.textContent = SAYS[kind];
      button.append(says);
      button.addEventListener("click", () => goToTree(`new=${kind}`));
      return button;
    });
    group.append(...kinds);
    place.replaceChildren(group);
    kinds[0]!.focus();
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
      void treePortraits?.then((drawing) => drawing.rest(), () => undefined);
      portraits = treePortraits = undefined;
      list.replaceChildren();
      for (const address of addresses.splice(0)) URL.revokeObjectURL(address);
      options.closed();
      return;
    }
    const others = options.shelf().reverse().map(({ at, state }): Place => {
      catchUp(state, Date.now());
      return placeOfJar(state, at);
    });
    const trees = options.hasTrees ? allTrees(Date.now()) : [];
    message.textContent = "";
    const cards = inOrder([...others, placeOfJar(options.current), ...trees.map(placeOfTree)]).map(createPlace);
    const free = [
      createFree("A new jar", () => {
        show(false);
        options.startNew();
      }),
    ];
    if (options.hasTrees) free.push(createFree("A new tree", (place) => (trees.length === 0 ? goToTree("") : chooseTree(place))));
    list.replaceChildren(...cards.map(({ card }) => card), ...free);
    list.querySelector<HTMLElement>("[aria-current]")?.focus();
    void refresh(cards);
  };

  // A browser may bring the page back as it was when a tree was taken from it.
  window.addEventListener("pageshow", ({ persisted }) => persisted && show(false));
  document.querySelector("#shelf-close")!.addEventListener("click", () => show(false));
  /** Opens it, at whatever has this number if there is one, and says whether that worked. */
  const see = (at?: number): boolean => {
    try {
      show(true);
      if (at !== undefined) list.querySelector<HTMLElement>(`[data-id="${at}"] > button`)?.focus();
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
  const day = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / DAY_MS);
  return `/shelf/${state.seed}?of=${hashOf(text)}-${day}`;
}

function hashOf(text: string): number {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  return hash;
}

const TREES: Record<TreeKind, string> = { elm: "Elm", maple: "Maple" };
const SAYS: Record<TreeKind, string> = { elm: "Green all year", maple: "Turns red in autumn" };

/** How long a tree has been with the player, because it was old already when it came. */
function treeAge({ age, since }: Bonsai): string {
  const days = Math.floor((age - since) / DAY_MS);
  return days === 0 ? "came today" : days === 1 ? "here for a day" : `here for ${days} days`;
}

/** Trees have a page of their own, which reads after the # what is wanted. The switches in the address go along. */
function goToTree(wanted: string): void {
  window.location.assign(`bonsai.html${window.location.search}${wanted && `#${wanted}`}`);
}
