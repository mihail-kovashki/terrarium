import { DAY_MS } from "./growth";
import { isPlant, type Item } from "./items";
import type { JarState } from "./state";

/** What a jar looked like when it reached an age, along with what the player wrote then. */
export interface Page extends Pick<JarState, "landscape" | "soil" | "layers" | "scatter" | "lines" | "furrows" | "trails" | "water" | "items"> {
  /** The age of the jar, in days. */
  day: number;
  words: string;
  /** Worked out later from what was still standing, for a jar from before there were pages. */
  guessed: boolean;
}

/** More than a few words don't fit on a label. */
export const MOST_WORDS = 160;

const YEAR = 365;
/** The next age after this many days at which a jar is remembered: a day, a week, a month, and then every year. */
const pageAfter = (day: number): number => [1, 7, 30].find((next) => next > day) ?? (Math.floor(day / YEAR) + 1) * YEAR;

/** The ages between two others, in days, at which a page is kept. The later one counts and the earlier doesn't. */
export function pagesBetween(from: number, to: number): number[] {
  const days: number[] = [];
  // A jar whose clock was wrong for a century needs no hundred pages.
  for (let day = pageAfter(from / DAY_MS); day * DAY_MS <= to && days.length < 12; day = pageAfter(day)) days.push(day);
  return days;
}

/** Whether nothing was ever put into it, or everything was taken out again. */
export const isBare = ({ items, layers, scatter }: JarState): boolean => items.length === 0 && layers.length === 0 && scatter.length === 0;

const pageOf = (state: JarState, day: number, words: string, items: Item[], guessed: boolean): Page => {
  const { landscape, soil, layers, scatter, lines, furrows, trails, water } = state;
  return { day, words, guessed, landscape, soil, layers, scatter, lines, furrows, trails, water, items };
};

/**
 * Keeps a page for each age that a jar reaches when this much time passes.
 * Call it before the time has passed. Nothing is moved while nobody is there,
 * so the jar at that age is the present one, a little older.
 */
export function remember(state: JarState, ms: number): void {
  for (const day of pagesBetween(state.age, state.age + ms)) {
    if (isBare(state)) continue;
    const later = day * DAY_MS - state.age;
    const items = state.items.map((item) => (isPlant(item.kind) ? { ...item, age: item.age + later } : { ...item }));
    state.pages = [...state.pages, pageOf(state, day, state.words, items, false)];
    state.words = "";
  }
}

/** Pages for a jar that was never asked to remember, from the plants that are still there. What was moved or taken out is not on them. */
export function guessPages(state: JarState): Page[] {
  if (isBare(state)) return [];
  return pagesBetween(0, state.age).flatMap((day) => {
    const ago = state.age - day * DAY_MS;
    const items = state.items.flatMap((item) => {
      if (!isPlant(item.kind)) return { ...item };
      return item.age >= ago ? { ...item, age: item.age - ago } : [];
    });
    return pageOf(state, day, "", items, true);
  });
}

/** A page as a jar of its own, to be drawn. What came by itself is not on it. */
export function jarOn(page: Page, state: JarState): JarState {
  const { landscape, soil, layers, scatter, lines, furrows, trails, water, items, day } = page;
  return { ...state, landscape, soil, layers, scatter, lines, furrows, trails, water, items, age: day * DAY_MS, finds: [], livedTo: 0, pages: [], words: "", hands: [], aside: false };
}
