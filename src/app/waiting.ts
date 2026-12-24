/**
 * What stands on the page until the jar can be drawn. For somebody new it is a picture of the very jar they are
 * about to get, seen from where the game will show it, and it melts into the real one. This file comes with the
 * first question, so it must not import anything large.
 */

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

let shown: Pictured | undefined;
/** How far the game has moved the jar up, once it is known. */
let raised: number | undefined;
/** What is left of that beside the usual room goes for the whole picture. It is only a few points. */
const settle = () => {
  const { lifted } = sizeOf(window.innerWidth, window.innerHeight);
  place()?.style.setProperty("--lifted", `${lifted - (raised ?? lifted)}px`);
};

/** Puts a picture where the jar will be. Once the jar can be seen, it does nothing. */
export async function standIn(what: Pictured): Promise<void> {
  shown = what;
  const image = new Image();
  image.alt = "";
  image.src = fileOf(what);
  try {
    await image.decode();
  } catch {
    // The outline of a jar stands there without it.
    return;
  }
  const coming = place();
  if (!coming || coming.classList.contains("melting") || shown !== what) return;
  const fit = () => {
    const { width, height } = sizeOf(window.innerWidth, window.innerHeight);
    Object.assign(image.style, { width: `${width}px`, height: `${height}px` });
    settle();
  };
  fit();
  window.addEventListener("resize", fit);
  // The one before stays below it until it is there.
  const before = coming.querySelectorAll("img");
  coming.append(image);
  coming.classList.add("pictured");
  image.addEventListener("animationend", () => before.forEach((one) => one.remove()), { once: true });
}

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
  const takes = hour >= DAY.from && hour <= DAY.to ? MELTS_MS.day : MELTS_MS.else;
  coming.style.setProperty("--melts", `${takes}ms`);
  coming.classList.add("melting");
  setTimeout(() => coming.remove(), takes);
}
