import { FIRST_LANDSCAPE } from "../firstLandscape";
import { keep, readKept, readKeptJson } from "./kept";
import { isWhole } from "./release";

/**
 * The first question, for somebody who has never been here. It is on the page before the game itself is even
 * fetched, because on a first visit that and the graphics take seconds, and people look at the two pictures for
 * a while anyway. So this file must not import anything large, such as the landscapes or three.js.
 */

const BEGUN = "terrarium.begun";
// The names under which `tryouts.ts` keeps its switches and `storage.ts` its jars. `tests/beginning.test.ts` holds them together.
const TRY = "terrarium.try";
const SAVE = "terrarium.save";
const BEFORE = "terrarium.before";

export type Way = "planted" | "empty" | "landscape";

/** Whether nobody has done anything in this browser yet. */
export const isNewcomer = ({ items, landscape }: { items: readonly unknown[]; landscape: string }, { others, begun }: { others: boolean; begun: boolean }): boolean =>
  items.length === 0 && landscape === FIRST_LANDSCAPE && !others && !begun;

type Keeps = Parameters<typeof readKept>[1];

/** The same, told from what the browser keeps without reading a whole jar. When in doubt, it is no newcomer. */
export function looksNew(getStore?: Keeps): boolean {
  if (readKept(BEGUN, getStore) !== null) return false;
  const others = readKept(BEFORE, getStore);
  if (others !== null && others !== "[]") return false;
  if (readKept(SAVE, getStore) === null) return true;
  const jar = readKeptJson(SAVE, getStore) as { items?: unknown; landscape?: unknown } | undefined;
  return Array.isArray(jar?.items) && typeof jar.landscape === "string" && isNewcomer({ items: jar.items, landscape: jar.landscape }, { others: false, begun: false });
}

/** Whether the first question is switched on, as `tryouts.ts` would say, which brings every experiment along. */
export function asksFirst(search: string, whole = isWhole(search), getStore?: Keeps): boolean {
  const on = (new URLSearchParams(search).get("try") ?? readKept(TRY, getStore) ?? "").split(",");
  return whole || on.includes("welcome") || on.includes("together");
}

let asked: Promise<Way | undefined> | undefined;

/** The answer to the first question, or nothing if it was closed without one. Asks it, unless it has been asked. */
export const askHow = (): Promise<Way | undefined> => (asked ??= ask());
/** The same, but only if it was asked already. */
export const askedHow = (): typeof asked => asked;

/** Longer than this the game does not wait for two small pictures. */
const PICTURES_MS = 1500;

/** Resolves once the question is on the screen with its pictures. What the game does first would hold them up for half a second. */
export async function questionShown(): Promise<void> {
  const pictures = [...document.querySelectorAll<HTMLImageElement>("#welcome img")].map((image) => image.decode().catch(() => {}));
  const late = new Promise((done) => setTimeout(done, PICTURES_MS));
  await Promise.race([Promise.all(pictures).then(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done)))), late]);
}

/** Two ways to begin, alike in size, and a quiet third. Escape leaves the bare jar with its usual hint. */
function ask(): Promise<Way | undefined> {
  const dialog = document.createElement("dialog");
  dialog.id = "welcome";
  dialog.setAttribute("aria-labelledby", "welcome-title");
  const title = document.createElement("h2");
  title.id = "welcome-title";
  title.textContent = "How would you like to begin?";
  const ways = document.createElement("div");
  ways.className = "ways";
  let answer: Way | undefined;

  const button = (means: Way, ...inside: (Node | string)[]) => {
    const made = document.createElement("button");
    made.type = "button";
    made.append(...inside);
    made.addEventListener("click", () => {
      keep(BEGUN, "yes");
      answer = means;
      dialog.close();
    });
    return made;
  };
  const way = (means: Way, label: string, about: string) => {
    const image = document.createElement("img");
    image.src = `welcome/${means}.webp`;
    image.alt = "";
    image.width = image.height = 480;
    const name = document.createElement("strong");
    name.textContent = label;
    const words = document.createElement("span");
    words.textContent = about;
    ways.append(button(means, image, name, words));
  };
  way("planted", "A planted jar", "Move or add whatever you like");
  way("empty", "An empty jar", "Plant it all yourself");
  const other = button("landscape", "or choose another landscape");
  other.className = "other";

  dialog.append(title, ways, other);
  // Shortcuts of the game shouldn't reach the jar behind it.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.tabIndex = -1;
  document.body.append(dialog);
  dialog.showModal();
  // It would begin at the first of the two, and the ring around that would look like advice.
  dialog.focus();
  return new Promise((done) =>
    dialog.addEventListener("close", () => {
      dialog.remove();
      done(answer);
    }),
  );
}
