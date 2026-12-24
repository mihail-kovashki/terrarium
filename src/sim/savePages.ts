import { isPlant, type Item } from "./items";
import { DAY_MS } from "./growth";
import type { Page } from "./pages";
import { SOIL_PRECISION } from "./soil";
import type { JarState } from "./state";

/** How the parts of a page are written. They are those of the jar itself, and come from `save.ts`. */
export interface Parts {
  write: { [Part in "layers" | "scatter" | "lines" | "furrows" | "trails"]: (value: JarState[Part]) => unknown };
  read: {
    layers(value: unknown, points: number): JarState["layers"];
    scatter(value: unknown): JarState["scatter"];
    lines(value: unknown): JarState["lines"];
    furrows(value: unknown): JarState["furrows"];
    trails(value: unknown): JarState["trails"];
    item(value: unknown): Item;
  };
}

type Whole = Omit<Page, "day" | "words" | "guessed">;
const PARTS = ["layers", "scatter", "lines", "furrows", "trails"] as const;

/**
 * Writes the pages of a jar. Little changes from one to the next, so each says
 * only how it differs from the one after it, and the last from the jar itself.
 * That keeps a page to a few hundred bytes, unless the jar was made anew.
 */
export function writePages(state: JarState, { write }: Parts): unknown[] {
  return state.pages.map((page, i) => {
    const next: Whole = state.pages[i + 1] ?? state;
    const passed = ageAt(state, i + 1) - page.day * DAY_MS;
    const written: Record<string, unknown> = { day: page.day, words: page.words, guessed: page.guessed };
    if (page.landscape !== next.landscape) written.landscape = page.landscape;
    if (page.water !== next.water) written.water = page.water;
    const soil = changes(page.soil.heights, next.soil.heights);
    if (soil.length > 0) written.soil = soil;
    for (const part of PARTS) {
      const own = (write[part] as (value: unknown) => unknown)(page[part]);
      const later = (write[part] as (value: unknown) => unknown)(next[part]);
      if (JSON.stringify(own) !== JSON.stringify(later)) written[part] = own;
    }
    const known = new Map(next.items.map((item) => [item.id, JSON.stringify(rounded(younger(item, passed)))]));
    written.items = page.items.map((item) => (known.get(item.id) === JSON.stringify(rounded(item)) ? item.id : item));
    return written;
  });
}

/** Puts the pages together again, from the last to the first. Throws when they don't fit the jar. */
export function readPages(value: unknown, state: JarState, { read }: Parts): Page[] {
  if (!Array.isArray(value)) throw new Error("pages is not a list");
  const pages: Page[] = [];
  let next: Whole = state;
  let time = state.age;
  for (const written of (value as Record<string, unknown>[]).toReversed()) {
    const { day, words, landscape = next.landscape, water = next.water, items } = written;
    if (typeof day !== "number" || !Number.isFinite(day) || !Array.isArray(items)) throw new Error("a page is not whole");
    const passed = time - day * DAY_MS;
    const known = new Map(next.items.map((item) => [item.id, item]));
    const page: Page = {
      day,
      words: String(words ?? ""),
      guessed: written.guessed === true,
      landscape: String(landscape),
      water: typeof water === "number" ? water : null,
      soil: written.soil === undefined ? next.soil : { ...next.soil, heights: apply(next.soil.heights, written.soil) },
      layers: written.layers === undefined ? next.layers : read.layers(written.layers, next.soil.heights.length),
      scatter: written.scatter === undefined ? next.scatter : read.scatter(written.scatter),
      lines: written.lines === undefined ? next.lines : read.lines(written.lines),
      furrows: written.furrows === undefined ? next.furrows : read.furrows(written.furrows),
      trails: written.trails === undefined ? next.trails : read.trails(written.trails),
      items: items.map((item: unknown) => {
        if (typeof item !== "number") return read.item(item);
        const later = known.get(item);
        if (!later) throw new Error(`item ${item} is on no page`);
        return younger(later, passed);
      }),
    };
    pages.unshift(page);
    next = page;
    time = day * DAY_MS;
  }
  return pages;
}

const ageAt = (state: JarState, i: number): number => (i < state.pages.length ? state.pages[i]!.day * DAY_MS : state.age);

const younger = (item: Item, by: number): Item => (isPlant(item.kind) ? { ...item, age: item.age - by } : { ...item });

/** Ages are added up in small steps, so the last digits differ. A second is nothing to a plant. */
const rounded = (item: Item): Item => ({ ...item, age: Math.round(item.age / 1000) });

const whole = (height: number): number => Math.round(height * SOIL_PRECISION);

/** Where one ground differs from another: how many places to pass over, how many differ, and then those as they are. */
function changes(own: readonly number[], next: readonly number[]): number[] {
  const written: number[] = [];
  let since = 0;
  for (let i = 0; i < own.length; i++) {
    if (whole(own[i]!) === whole(next[i]!)) continue;
    let end = i;
    while (end < own.length && whole(own[end]!) !== whole(next[end]!)) end++;
    written.push(i - since, end - i, ...own.slice(i, end).map(whole));
    i = since = end;
  }
  return written;
}

function apply(heights: readonly number[], value: unknown): number[] {
  const written = value as number[];
  const made = [...heights];
  let at = 0;
  for (let i = 0; i < written.length; ) {
    at += written[i]!;
    const count = written[i + 1]!;
    for (let k = 0; k < count; k++) made[at++] = written[i + 2 + k]! / SOIL_PRECISION;
    i += 2 + count;
  }
  if (made.length !== heights.length || made.some((height) => !Number.isFinite(height))) throw new Error("the ground of a page is broken");
  return made;
}
