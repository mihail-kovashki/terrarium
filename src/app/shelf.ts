import type * as THREE from "three";
import { FIRST_LANDSCAPE, landscapeOf, LANDSCAPES } from "../landscape";
import { loadGlass } from "../render/glass";
import { atHour } from "../render/daylight";
import { createPortraits, SCALE } from "../render/portrait";
import { loadModels } from "../render/shape";
import type { createTreePortraits } from "../bonsai/portrait";
import type { Bonsai } from "../sim/bonsai/keep";
import { TREE_KINDS, type TreeKind } from "../sim/bonsai/kinds";
import { catchUp, DAY_MS } from "../sim/growth";
import { serialize } from "../sim/save";
import type { JarState } from "../sim/state";
import { ageOf } from "./age";
import { foundDoor } from "./doors";
import { download, share, sharesPictures } from "./download";
import { hourAlong } from "./hourControl";
import { createGlows, darkAt, lowSunAt, NIGHT_HOUR, NO_GLOWS, readGlows, type Glows } from "./evening";
import { nameOfJar, renameJar } from "./names";
import { outlineOf, treeOutline, wideOf } from "./shelfOutline";
import type { Shelved } from "./storage";
import type { Missing } from "./unread";
import { keep, readKeptJson } from "./kept";
import { askCalm } from "../render/calm";
import { rememberedSeason } from "./seasonControl";
import { drawShelf, wallpaperSize } from "./shelfPicture";
import { allTrees } from "./trees";

interface Options {
  renderer: THREE.WebGLRenderer;
  current: JarState;
  /** Whether plants are on their way into it. */
  planting(): boolean;
  /** The other jars. */
  shelf(): Shelved[];
  /** Those that can't be read, and so can't be shown. */
  missing(): Missing[];
  /** Saves one of them as a file, and returns what to say then. */
  saveMissing(one: Missing): string;
  /** Opens another jar. The page loads again if that works, and otherwise it says why not. */
  take(jar: Shelved): string | undefined;
  startNew(): void;
  /** Called before it opens, to put everything down. */
  opening(): void;
  /** Called when it closes, because the pictures have dressed what all jars share. */
  closed(): void;
  /** Whether trees in trays stand between the jars, and new ones begin here. */
  hasTrees: boolean;
  /** The hour whose light falls on the shelf, or nothing when it is always day there. */
  hour?: (() => number | undefined) | undefined;
  /** The hour that was chosen instead of the present one. It goes along to a tree. */
  chosenHour?(): number | undefined;
}

const ORDER_KEY = "terrarium.shelf";
const PICTURES = "terrarium-shelf-3";
/** Some of these show the dew of another jar. */
const OLD_PICTURES = "terrarium-shelf-2";
/** Of a jar that is less in sight than this, in pixels, nobody sees enough to miss it. */
const SLIVER = 80;
/** A quiet moment between two pictures, in milliseconds, so that the page stays quick. */
const PAUSE = 60;
/** Pixels to a unit on the page. The tallest vessel just fits under the next board, and all have the same scale. */
const UNIT = 80;
/** Trees grow, so each has the room of a large one. A tree that is wider yet leans over its neighbours' places a little. */
const TREE_WIDE = 2.12;
/** Whoever comes from a dark jar finds the shelf in the last light, and then it falls. */
const LAST_LIGHT = 0.3;
/** The light follows the clock this often, in milliseconds. */
const CLOCK = 20_000;
/** What glows in a picture is kept with it. */
const GLOWS = "x-glows";
/** The key of the same picture at night. */
const nightKey = (key: string) => key.replace("?of=", "/night?of=");

/** Whatever stands on the shelf: a jar, or a tree in its tray. */
interface Place {
  /** What its name and its place go by. */
  id: number;
  /** What it is called without a name of its own. */
  label: string;
  age: string;
  /** Says what the name is for. */
  names: string;
  /** How wide its picture will be, and nearly how high, in units. */
  size: { wide: number; high: number };
  /** Stands there until its picture does. */
  outline(): SVGSVGElement;
  /** Changes whenever it would look different. */
  key: string;
  /** The jar behind the shelf. */
  isOpen: boolean;
  /** Opens it, or says why not. */
  open(): string | undefined;
  /** Gives nothing once it is no longer wanted. */
  draw(wanted: () => boolean): Promise<HTMLCanvasElement | undefined>;
  /** The same at night, with what glows in it. */
  drawNight(wanted: () => boolean): Promise<({ picture: HTMLCanvasElement } & Glows) | undefined>;
  /** The address of a picture for when it could not be drawn. */
  standIn?: string;
}

interface Card {
  card: HTMLElement;
  image: HTMLImageElement;
  /** Lies over the other one, and shows as much as it is night. */
  atNight: HTMLImageElement;
  place: Place;
  /** What it is called on its label now. */
  name(): string;
  /** What glows in it, once its picture at night is there. */
  glows: Glows;
}
/** One of the two pictures of a thing. */
interface Shot {
  card: Card;
  place: Place;
  image: HTMLImageElement;
  key: string;
  night: boolean;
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

  const showPicture = ({ card, image, night, place }: Shot, blob: Blob, glows: Glows) => {
    if (night) {
      card.glows = glows;
      const both = image.parentElement!;
      const front = both.parentElement!;
      for (const old of front.parentElement!.querySelectorAll("i")) old.remove();
      const { behind, before } = createGlows(glows, place.id % 1000);
      front.before(...behind);
      front.append(...before);
      both.classList.add("at-night");
    }
    const address = URL.createObjectURL(blob);
    addresses.push(address);
    image.style.aspectRatio = "";
    image.addEventListener(
      "load",
      () => {
        const { naturalWidth, naturalHeight } = image;
        image.style.height = `${(naturalHeight / SCALE) * UNIT}px`;
        // Whatever waits for its picture beside this one takes the same room.
        const other = night ? image.previousElementSibling : null;
        if (other instanceof HTMLElement && !other.classList.contains("there")) Object.assign(other.style, { height: image.style.height, aspectRatio: `${naturalWidth} / ${naturalHeight}` });
      },
      { once: true },
    );
    image.src = address;
    image.classList.remove("stand-in");
    image.classList.add("there");
  };

  const refresh = async (cards: readonly Card[]) => {
    const mine = visit;
    let kept = "caches" in window ? await caches.open(PICTURES).catch(() => undefined) : undefined;
    if (kept) void caches.delete(OLD_PICTURES).catch(() => undefined);
    // At night nobody needs a new picture by day, but an old one is good until the light has fallen.
    const dark = darkness();
    const shots = cards.flatMap((card): Shot[] => {
      const { place, image, atNight } = card;
      return [
        ...(dark > 0 ? [{ card, place, image: atNight, key: nightKey(place.key), night: true }] : []),
        { card, place, image, key: place.key, night: false },
      ];
    });
    const wanting: Shot[] = [];
    /** Pictures of the open jar from before the player changed something in it. */
    const wrong = new Set<Shot>();
    for (const shot of shots) {
      const { key } = shot;
      let fresh: Response | undefined;
      try {
        fresh = await kept?.match(key);
        const any = fresh ?? (await kept?.match(key, { ignoreSearch: true }));
        // Whoever has just planted something looks for it. A jar that only grew may show how it was yesterday until it is drawn.
        if (!fresh && any && shot.place.isOpen && (await kept!.keys(key, { ignoreSearch: true })).every(({ url }) => !isSameButOlder(url, key))) wrong.add(shot);
        else if (any) showPicture(shot, await any.blob(), readGlows(any.headers.get(GLOWS)));
      } catch {
        // Every picture is taken anew then.
        kept = undefined;
      }
      if (!fresh && (shot.night || dark < 1)) wanting.push(shot);
    }
    // What has no right picture comes first, then what shows in this light, those in sight before the others, and each time from left to right and from top to bottom.
    const outOfSight = new Set(
      cards.filter(({ card }) => {
        const { top, bottom } = card.getBoundingClientRect();
        return bottom < SLIVER || top > window.innerHeight - SLIVER;
      }),
    );
    // Of the two pictures of each, one hardly shows and can wait.
    const second = ({ night }: Shot) => Number(night !== dark > 0.5);
    const late = (shot: Shot) => [Number(!wrong.has(shot)), second(shot), Number(outOfSight.has(shot.card)), cards.indexOf(shot.card)];
    const turns = new Map(wanting.map((shot) => [shot, late(shot)]));
    wanting.sort((a, b) => turns.get(a)!.map((value, i) => value - turns.get(b)![i]!).find((apart) => apart !== 0) ?? 0);
    for (const shot of wanting) {
      const { place, image, key, night } = shot;
      await new Promise((done) => window.setTimeout(done, PAUSE));
      if (mine !== visit || !open) return;
      try {
        const wanted = () => mine === visit && open;
        const drawn = night ? await place.drawNight(wanted) : await place.draw(wanted).then((picture) => picture && { picture, ...NO_GLOWS });
        if (!drawn) return;
        const { picture, ...glows } = drawn;
        const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/webp", 0.9));
        if (mine !== visit) return;
        if (!blob) throw new Error("the picture is empty");
        showPicture(shot, blob, glows);
        await kept?.put(key, new Response(blob, night ? { headers: { [GLOWS]: JSON.stringify(glows) } } : undefined)).catch(() => undefined);
      } catch (error) {
        console.warn("Something could not be drawn for the shelf", error);
        showStandIn(image, place.standIn);
      }
    }
    if (options.hour && mine === visit) saver.hidden = false;
    // Pictures of how jars used to look are no longer needed.
    const current = new Set(cards.flatMap(({ place: { key } }) => [key, nightKey(key)]).map((key) => new URL(key, window.location.href).href));
    for (const { url } of (await kept?.keys().catch(() => [])) ?? []) {
      if (!current.has(url)) await kept?.delete(url).catch(() => undefined);
    }
  };

  /** `shelved` is the jar as it stands on the shelf, or nothing for the one that is open. */
  const placeOfJar = (state: JarState, shelved?: Shelved): Place => {
    const { vessel } = state.soil;
    const { rim } = vessel;
    return {
      id: state.seed,
      label: landscapeOf(state.landscape).label,
      age: state.aside ? `${ageOf(state)}, as you had it` : ageOf(state, !shelved && options.planting()),
      names: "Name of the jar",
      size: { wide: wideOf(vessel), high: rim + 0.42 },
      outline: () => outlineOf(vessel, UNIT),
      key: keyOf(state),
      isOpen: !shelved,
      open: () => shelved && options.take(shelved),
      async draw(wanted) {
        await Promise.all([loadModels(state.items.flatMap(({ model }) => model ?? [])), loadGlass(state.soil.vessel)]);
        if (!wanted()) return undefined;
        portraits ??= createPortraits(options.renderer);
        return portraits.draw(state, wanted);
      },
      async drawNight(wanted) {
        await Promise.all([loadModels(state.items.flatMap(({ model }) => model ?? [])), loadGlass(state.soil.vessel)]);
        if (!wanted()) return undefined;
        portraits ??= createPortraits(options.renderer);
        const look = landscapeOf(state.landscape);
        return portraits.lit(state, wanted, SCALE, look, atHour(look, NIGHT_HOUR));
      },
      standIn: `landscapes/${LANDSCAPES.has(state.landscape) ? state.landscape : FIRST_LANDSCAPE}.webp`,
    };
  };
  const placeOfTree = (tree: Bonsai): Place => ({
    id: tree.id,
    label: TREES[tree.kind],
    age: treeAge(tree),
    names: "Name of the tree",
    size: { wide: TREE_WIDE, high: 2 },
    outline: () => treeOutline(TREE_WIDE, UNIT),
    key: `/shelf/tree-${tree.id}?of=${hashOf(JSON.stringify([tree.kind, tree.seed, tree.deeds, rememberedSeason(() => window.localStorage, tree.id)]))}-${Math.floor(tree.age / DAY_MS)}`,
    isOpen: false,
    open: () => void goToTree({ tree: String(tree.id) }, options.chosenHour?.()),
    draw: (wanted) => drawTree(tree, wanted),
    drawNight: (wanted) => drawTree(tree, wanted, NIGHT_HOUR).then((picture) => picture && { picture, ...NO_GLOWS }),
  });
  const drawTree = async (tree: Bonsai, wanted: () => boolean, hour?: number) => {
    // Only whoever has a tree needs what draws one.
    treePortraits ??= import("../bonsai/portrait").then(({ createTreePortraits }) => createTreePortraits(options.renderer));
    const drawing = await treePortraits;
    return wanted() ? drawing.draw(tree, wanted, SCALE, hour) : undefined;
  };

  const createPlace = (place: Place): Card => {
    const { id, label, size, isOpen } = place;
    const card = document.createElement("div");
    card.className = "shelved";
    card.dataset.id = String(id);
    // Its place never changes, so that nothing moves to another board while the pictures come.
    card.style.width = `${Math.ceil(size.wide * UNIT)}px`;
    const button = document.createElement("button");
    button.type = "button";
    const image = document.createElement("img");
    image.alt = "";
    // About as large as its picture will be, so that little moves when it comes.
    image.style.height = `${size.high * UNIT}px`;
    image.style.aspectRatio = String(size.wide / size.high);
    const atNight = document.createElement("img");
    atNight.alt = "";
    if (options.hour) {
      // Light on the wall lies behind everything, and the two pictures are mixed with nothing but each other.
      const [thing, front, both] = ["thing", "front", "both"].map((name) => Object.assign(document.createElement("span"), { className: name })) as [HTMLElement, HTMLElement, HTMLElement];
      both.append(image, atNight);
      front.append(both);
      thing.append(front);
      button.append(thing);
    } else button.append(image);
    button.append(place.outline());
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
    return { card, image, atNight, place, name: () => name.value.trim() || label, glows: NO_GLOWS };
  };

  /** The place of a jar that can't be read. Without a word, it would look lost. */
  const createMissing = (one: Missing) => {
    const place = document.createElement("div");
    place.className = "shelved missing";
    const words = document.createElement("div");
    const says = document.createElement("p");
    says.textContent = one.newer ? "Only the newer version of the game can show it. It is still kept here." : "It couldn't be read. It is still kept here as it was.";
    const save = document.createElement("button");
    save.type = "button";
    save.textContent = "Save it as a file";
    save.setAttribute("aria-label", `Save ${one.name} as a file`);
    save.addEventListener("click", () => void (message.textContent = options.saveMissing(one)));
    words.append(says, save);
    const tag = document.createElement("div");
    tag.className = "tag";
    const name = document.createElement("strong");
    name.textContent = one.name;
    tag.append(name);
    place.append(words, tag);
    return place;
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
      button.addEventListener("click", () => goToTree({ new: kind }, options.chosenHour?.()));
      return button;
    });
    group.append(...kinds);
    place.replaceChildren(group);
    kinds[0]!.focus();
  };

  const calm = askCalm();
  const darkness = () => {
    const hour = options.hour?.();
    return hour === undefined ? 0 : darkAt(hour);
  };
  /** Puts the shelf in the light of the hour, or in as little less darkness as `atMost` says. */
  const light = (atMost = 1) => {
    const dark = Math.min(darkness(), atMost);
    page.style.setProperty("--dark", dark.toFixed(3));
    page.style.setProperty("--low-sun", lowSunAt(options.hour?.() ?? 12).toFixed(3));
    page.classList.toggle("late", dark > 0.45);
    if (calm.matches) settle();
  };
  /** Once it is fully night, only one picture of each is left to draw. */
  const settle = () => page.classList.toggle("deep", darkness() === 1);
  page.addEventListener("transitionend", ({ target, propertyName }) => {
    if (target === page && propertyName === "--dark") settle();
  });
  let clock = 0;
  let standing: readonly Card[] = [];
  /** The picture of the shelf, when it only waits for another press to be sent. */
  let ready: File | undefined;
  /** All of the shelf as it stands, for a wallpaper or for somebody. What could not be drawn is left out. */
  const savePicture = async () => {
    const there = (image: HTMLImageElement) => (image.classList.contains("there") && !image.classList.contains("stand-in") ? image : undefined);
    const things = standing
      .map(({ place, image, atNight, name, glows }) => ({ name: name(), age: place.age, day: there(image), night: there(atNight), ...glows }))
      .filter(({ day, night }) => day ?? night);
    const lowSun = lowSunAt(options.hour?.() ?? 12);
    const picture = drawShelf(things, { dark: darkness(), lowSun }, ...wallpaperSize(window.screen, window.devicePixelRatio));
    const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, "image/jpeg", 0.93));
    if (!blob) throw new Error("the picture is empty");
    return new File([blob], "Your shelf.jpg", { type: "image/jpeg" });
  };
  const saver = document.querySelector<HTMLButtonElement>("#shelf-save")!;
  saver.addEventListener("click", async () => {
    saver.disabled = true;
    message.textContent = "";
    try {
      const file = ready ?? (await savePicture());
      ready = undefined;
      if (!sharesPictures(file)) download(file.name, file);
      else if ((await share(file)) !== "open") {
        ready = file;
        message.textContent = "Your picture is ready. Press once more to send it.";
      }
    } catch (error) {
      console.warn("The shelf could not be saved as a picture", error);
      message.textContent = "The picture could not be made.";
    }
    saver.disabled = false;
  });
  const show = (next: boolean) => {
    if (next === open) return;
    if (next) options.opening();
    open = next;
    visit += 1;
    page.hidden = !open;
    document.body.classList.toggle("shelving", open);
    window.clearInterval(clock);
    saver.hidden = true;
    ready = undefined;
    if (!open) {
      portraits?.rest();
      void treePortraits?.then((drawing) => drawing.rest(), () => undefined);
      portraits = treePortraits = undefined;
      list.replaceChildren();
      standing = [];
      for (const address of addresses.splice(0)) URL.revokeObjectURL(address);
      options.closed();
      return;
    }
    foundDoor("shelf");
    const others = options.shelf().reverse().map((shelved): Place => {
      catchUp(shelved.state, Date.now());
      return placeOfJar(shelved.state, shelved);
    });
    const trees = options.hasTrees ? allTrees(Date.now()) : [];
    message.textContent = "";
    const cards = inOrder([...others, placeOfJar(options.current), ...trees.map(placeOfTree)]).map(createPlace);
    standing = cards;
    const free = [
      createFree("A new jar", () => {
        show(false);
        options.startNew();
      }),
    ];
    if (options.hasTrees) free.push(createFree("A new tree", (place) => (trees.length === 0 ? goToTree({}, options.chosenHour?.()) : chooseTree(place))));
    list.replaceChildren(...cards.map(({ card }) => card), ...options.missing().map(createMissing), ...free);
    lookAt(list.querySelector<HTMLElement>("[aria-current]"));
    if (options.hour) {
      page.classList.remove("falling", "deep");
      light(calm.matches ? 1 : LAST_LIGHT);
      // The browser has to have seen the last light before it can fall.
      void page.offsetWidth;
      page.classList.add("falling");
      light();
      clock = window.setInterval(() => light(), CLOCK);
    }
    void refresh(cards);
  };

  /** Looks at one of them, with whole boards in the window. */
  const lookAt = (button: HTMLElement | null) => {
    if (!button) return;
    button.focus({ preventScroll: true });
    list.style.paddingBottom = "";
    page.scrollTop = 0;
    const { bottom, height } = button.parentElement!.getBoundingClientRect();
    const { top } = list.getBoundingClientRect();
    if (bottom <= window.innerHeight) return;
    const board = Math.round((bottom - top) / height) - 1;
    const fit = Math.max(Math.floor(window.innerHeight / height), 1);
    const first = top + (board - fit + 1) * height;
    // Below the last board there may have to be an empty one, or the page would not go so far.
    const short = first - (page.scrollHeight - page.clientHeight);
    if (short > 0) list.style.paddingBottom = `${parseFloat(getComputedStyle(list).paddingBottom) + short / (height / button.parentElement!.offsetHeight)}px`;
    page.scrollTop = first;
  };

  // A browser may bring the page back as it was when a tree was taken from it.
  window.addEventListener("pageshow", ({ persisted }) => persisted && show(false));
  document.querySelector("#shelf-close")!.addEventListener("click", () => show(false));
  /** Opens it, at whatever has this number if there is one, and says whether that worked. */
  const see = (at?: number): boolean => {
    try {
      show(true);
      if (at !== undefined) lookAt(list.querySelector<HTMLElement>(`[data-id="${at}"] > button`));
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
    close: () => show(false),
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
export function keyOf(state: JarState): string {
  const still = { ...state, age: 0, finds: [], livedTo: 0, pages: [], words: "", lastSeen: 0, nextId: 0, view: state.soil.vessel.view, items: state.items.map((item) => ({ ...item, age: 0 })) };
  const text = serialize(still);
  const day = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / DAY_MS);
  return `/shelf/${state.seed}?of=${hashOf(text)}-${day}`;
}

/** Whether two keys are of a jar with the same things in it, on whatever day. */
export function isSameButOlder(one: string, other: string): boolean {
  const things = (key: string) => key.slice(key.indexOf("?of="), key.lastIndexOf("-"));
  return things(one) === things(other);
}

function hashOf(text: string): number {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 33) ^ text.charCodeAt(i)) >>> 0;
  return hash;
}

const TREES: Record<TreeKind, string> = { elm: "Elm", maple: "Maple", pine: "Pine", cherry: "Cherry" };
const SAYS: Record<TreeKind, string> = { elm: "Green all year", maple: "Turns red in autumn", pine: "Forgives less", cherry: "Flowers as you cut it" };

/** How long a tree has been with the player, because it was old already when it came. */
function treeAge({ age, since }: Bonsai): string {
  const days = Math.floor((age - since) / DAY_MS);
  return days === 0 ? "came today" : days === 1 ? "here for a day" : `here for ${days} days`;
}

/** Trees have a page of their own, which reads after the # what is wanted. The switches in the address go along. */
function goToTree(wanted: Record<string, string>, hour: number | undefined): void {
  window.location.assign(`bonsai.html${window.location.search}#${new URLSearchParams({ ...wanted, ...hourAlong(hour) })}`);
}
