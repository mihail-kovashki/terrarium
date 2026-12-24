/**
 * What stands on the page until the jar can be drawn. For somebody new it is a picture of the very jar they are
 * about to get, seen from where the game will show it, and it melts into the real one. This file comes with the
 * first question, so it must not import anything large.
 */

import { readKeptJson } from "./kept";

/** What there is a picture of. `npm run pictures -- --welcome` takes them. */
export type Pictured = "planted" | "empty";

/**
 * In windows narrower than this, for their height, the camera steps back until the whole jar fits, and the jar's
 * size follows the width. `tests/waiting.test.ts` holds it to `fit` in `src/render/camera.ts`.
 */
export const NARROWEST = 0.6401;
/** Width over height of the two kinds of pictures. */
export const SHAPES = { wide: 2.4, tall: 0.42 } as const;
/**
 * The game moves the jar up to make room for its tools, but not what is behind it. The pictures are taken with the
 * usual room, as a part of the window's height, or of its width where that is what counts.
 */
export const LIFTED = { wide: 0.0215, tall: 0.1525 } as const;

/** By day a landscape has its own light, as in the pictures. At other hours the light changes too, and may take a little longer. */
const DAY = { from: 10.5, to: 15.5 } as const;
const MELTS_MS = { day: 700, else: 1500 } as const;
/** Longer than this nothing is waited for. */
const LONGEST_MS = 12_000;

const place = () => document.querySelector<HTMLElement>("#coming");
const kindFor = (aspect: number): keyof typeof SHAPES => (aspect < NARROWEST ? "tall" : "wide");
const kindNow = () => kindFor(window.innerWidth / window.innerHeight);
const fileOf = (what: Pictured) => `welcome/${what}-${kindNow()}.webp`;

/** How large a picture has to be for the jar in it to be as large as the real one, in pixels of the page. */
export function sizeOf(width: number, height: number): { width: number; height: number; lifted: number } {
  return kindFor(width / height) === "tall"
    ? { width, height: width / SHAPES.tall, lifted: width * LIFTED.tall }
    : { width: height * SHAPES.wide, height, lifted: height * LIFTED.wide };
}

/** Has a picture fetched before it is wanted. */
export const fetchPicture = (what: Pictured): void => void (new Image().src = fileOf(what));

/** How large a picture is shown in a window, how far the jar in it was moved up, and how far the game is likely to move it now if that is something else. */
type Frame = (width: number, height: number) => { width: number; height: number; lifted: number; likely?: number };
/** What is shown, or is about to be. */
let shown: string | undefined;
let frame: Frame = sizeOf;
/** How far the game has moved the jar up, once it is known. */
let raised: number | undefined;
/** What is left of that beside the usual room goes for the whole picture. It is only a few points. */
const settle = () => {
  const { lifted, likely = lifted } = frame(window.innerWidth, window.innerHeight);
  place()?.style.setProperty("--lifted", `${lifted - (raised ?? likely)}px`);
};

/** Puts a picture where the jar will be. Once the jar can be seen, it does nothing. */
async function put(source: string, framed: Frame): Promise<void> {
  shown = source;
  const image = new Image();
  image.alt = "";
  image.src = source;
  try {
    await image.decode();
  } catch {
    // The outline of a jar stands there without it.
    return;
  }
  const coming = place();
  if (!coming || coming.classList.contains("melting") || shown !== source) return;
  frame = framed;
  const fit = () => {
    const { width, height } = framed(window.innerWidth, window.innerHeight);
    Object.assign(image.style, { width: `${width}px`, height: `${height}px` });
    settle();
  };
  fit();
  window.addEventListener("resize", fit);
  // The one before stays below it until it is there.
  const before = coming.querySelectorAll("img");
  // The first one is there at once, because the page may stand still before it has faded in.
  if (before.length === 0) image.style.animation = "none";
  coming.append(image);
  coming.classList.add("pictured");
  image.addEventListener("animationend", () => before.forEach((one) => one.remove()), { once: true });
}

/** Puts there what somebody new is about to get. */
export const standIn = (what: Pictured): Promise<void> => put(fileOf(what), sizeOf);

/** Where the browser keeps how a jar looked when it was last seen. It is only for show, and `storage.ts` throws it away when a jar needs the room. */
export const LAST_LOOK = "terrarium.lastLook";
export interface LastLook {
  /** Whose jar it is, and from where it was seen. */
  seed: number;
  view: unknown;
  /** The window then, how narrow it could have been for that vessel, and how far the jar was moved up. */
  width: number;
  height: number;
  narrowest: number;
  lifted: number;
  /** The picture itself, as an address. */
  picture: string;
}

/** The jar's size goes by this. */
const scaleOf = (width: number, height: number, narrowest: number) => Math.min(height, width / narrowest);
/** How the picture of a jar has to be shown in another window. */
export const frameOf =
  ({ narrowest, ...then }: Pick<LastLook, "width" | "height" | "narrowest" | "lifted">): Frame =>
  (width, height) => {
    const larger = scaleOf(width, height, narrowest) / scaleOf(then.width, then.height, narrowest);
    // The tools are as large in any window, and so is the room for them.
    return { width: then.width * larger, height: then.height * larger, lifted: then.lifted * larger, likely: then.lifted };
  };

/** The tools take up another height in windows on the other side of these, as `bench.css` has it, and the jar then stands elsewhere. */
const OTHER_TOOLS = { widths: [600, 760], heights: [480] } as const;
const hasSameTools = (one: { width: number; height: number }, other: { width: number; height: number }) =>
  OTHER_TOOLS.widths.every((edge) => one.width > edge === other.width > edge) && OTHER_TOOLS.heights.every((edge) => one.height > edge === other.height > edge);

/** The last look at the jar that is about to be opened, if there is one that still fits it. */
export function lastLookAt(look: Partial<LastLook> | undefined, jar: { seed?: unknown; view?: unknown } | undefined, width: number, height: number): LastLook | undefined {
  if (!look || !jar || typeof look.picture !== "string" || !look.picture.startsWith("data:image/")) return undefined;
  if (look.seed !== jar.seed || JSON.stringify(look.view) !== JSON.stringify(jar.view)) return undefined;
  if (![look.width, look.height, look.narrowest].every((one) => typeof one === "number" && one > 0) || typeof look.lifted !== "number") return undefined;
  if (!hasSameTools(look as LastLook, { width, height })) return undefined;
  // In a window of another shape there would be nothing beside it.
  const now = frameOf(look as LastLook)(width, height);
  return now.width >= width - 1 && now.height >= height - 1 ? (look as LastLook) : undefined;
}

/** Shows a returning player their own jar as they left it. */
export function standInOwn(): void {
  const look = lastLookAt(readKeptJson(LAST_LOOK) as LastLook | undefined, readKeptJson("terrarium.save") as { seed?: unknown } | undefined, window.innerWidth, window.innerHeight);
  if (!look) return;
  own = true;
  void put(look.picture, frameOf(look));
}
/** Whether it is the player's own jar, whose light is the right one already. */
let own = false;

/** Whether a picture stands in front of the jar. */
export function isCovered(): boolean {
  const list = place()?.classList;
  return !!list?.contains("pictured") && !list.contains("melting");
}

/** The game moves the jar up a little to make room for its tools, and the picture goes with it. */
export function lift(pixels: number): void {
  raised = pixels;
  settle();
}

const awaited = new Set<Promise<unknown>>();
/** Something that belongs in the first picture of the jar, such as its plants. A person may take as long as they like. */
export function waitFor(something: Promise<unknown>, by: "game" | "person" = "game"): void {
  const late = by === "game" ? [new Promise((done) => setTimeout(done, LONGEST_MS))] : [];
  const waits = Promise.race([something.catch(() => {}), ...late]).then(() => void awaited.delete(waits));
  awaited.add(waits);
}
/** Whether everything that belongs in the first picture is there. */
export const isComplete = (): boolean => awaited.size === 0;

/** Lets go of whatever stood there, once the jar can be seen behind it. */
export function melt(hour = new Date().getHours() + new Date().getMinutes() / 60): void {
  const coming = place();
  if (!coming) return;
  if (!coming.classList.contains("pictured")) return coming.remove();
  const takes = own || (hour >= DAY.from && hour <= DAY.to) ? MELTS_MS.day : MELTS_MS.else;
  coming.style.setProperty("--melts", `${takes}ms`);
  coming.classList.add("melting");
  setTimeout(() => coming.remove(), takes);
}
