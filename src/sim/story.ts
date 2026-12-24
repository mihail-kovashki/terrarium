import { sameSnips } from "./shapes/snip";
import { DAY_MS, looksAge, stageAt } from "./growth";
import { isPlant, type Item } from "./items";
import { jarOn } from "./pages";
import type { SeasonName } from "./season";
import type { JarState } from "./state";
import { layOutItems } from "./surface";
import { tidings, type Tiding } from "./tidings";

/** One picture in the story of a jar. */
export interface Chapter {
  /** The age of the jar, in days. */
  day: number;
  kind: "page" | "moment" | "today";
  /** Which of the jar's pages it is. */
  page?: number;
  jar: JarState;
  /** What happened up to then that is most worth telling. */
  tiding?: Tiding | undefined;
  /** What the player wrote about it. */
  words: string;
}

/** So many pictures at most. They make one calm row, or two by two. */
export const MOST_CHAPTERS = 4;
/** Pictures closer together than this look the same, in days. */
const APART = 1.5;
/** A flower that has just opened is hardly open. */
const LATER = DAY_MS;

/** What is seen at once in a picture. A new frond is not. */
const isEvent = ({ did }: Tiding): boolean => did === "flowered" || did === "reached" || did === "met" || did === "outgrew";

const PLACE = ["x", "z", "turn", "scale", "lift", "tilt", "cut", "trim"] as const satisfies readonly (keyof Item)[];
/** Whether nothing was moved, taken out or built between two pages. Only then is it known how the jar looked in between. */
function isLeftAlone(before: JarState, after: JarState): boolean {
  const later = new Map(after.items.map((item) => [item.id, item]));
  const were = new Set(before.items.map(({ id }) => id));
  return (
    before.landscape === after.landscape &&
    before.items.every((item) => PLACE.every((key) => item[key] === later.get(item.id)?.[key]) && sameSnips(item.snips, later.get(item.id)?.snips ?? [])) &&
    after.items.every(({ id, kind }) => isPlant(kind) || were.has(id))
  );
}

/** Two pictures that differ by less than this show the same. */
const SAME = 0.1;
/** How much more it is worth to show something happen than to show an age. */
const HAPPENS = 0.25;
/** How different two jars look: from 0 when nothing has changed to 1 when all of it has. */
function differenceOf(before: JarState, after: JarState): number {
  const were = new Map(before.items.map((item) => [item.id, item]));
  const gone = before.items.filter(({ id }) => !after.items.some((item) => item.id === id)).length;
  const changed = after.items.reduce((all, item) => {
    const was = were.get(item.id);
    if (!was || PLACE.some((key) => key !== "trim" && was[key] !== item[key])) return all + 1;
    return all + (isPlant(item.kind) ? Math.min(Math.abs(stageAt(looksAge(item)) - stageAt(looksAge(was))), 1) : 0);
  }, gone);
  return changed / Math.max(after.items.length + gone, 1);
}

/** A jar some time earlier, as far as its plants tell. */
function earlier(jar: JarState, ms: number): JarState {
  const items = jar.items.flatMap((item) => (!isPlant(item.kind) ? [item] : item.age >= ms ? [{ ...item, age: item.age - ms }] : []));
  return { ...jar, age: jar.age - ms, items };
}

/**
 * The story of a jar in a few pictures: its pages, today, and what happened in
 * between that is worth a picture. All of it is worked out from what the save
 * holds anyway. Rests often, as `tidings` does.
 */
export function* storyOf(state: JarState, season: SeasonName): Generator<void, Chapter[]> {
  const chapters: Chapter[] = state.pages.map((page, i) => ({ day: page.day, kind: "page", page: i, jar: jarOn(page, state), words: page.words }));
  const today = state.age / DAY_MS;
  // Written on the day of a page, it says the same as that page.
  const same = chapters.length > 0 && today - chapters.at(-1)!.day < APART ? chapters.pop() : undefined;
  chapters.push({ day: today, kind: "today", jar: state, words: state.words || (same?.words ?? "") });
  const moments: Chapter[] = [];
  const told = new Set<string>();
  for (const [i, chapter] of chapters.entries()) {
    const before = chapters[i - 1];
    if (!before) continue;
    const { jar } = chapter;
    const all = yield* tidings(jar.items, layOutItems(jar.soil, jar.items).ground, (chapter.day - before.day) * DAY_MS, state.seed, season);
    const newsOf = ({ id, did }: Tiding) => `${jar.items.find((item) => item.id === id)!.kind} ${did}`;
    const fresh = all.filter(({ tiding }) => !told.has(newsOf(tiding)));
    if (isLeftAlone(before.jar, jar)) {
      for (const { tiding } of fresh) {
        if (tiding.ago === undefined || !isEvent(tiding)) continue;
        const ago = Math.max(tiding.ago - LATER, 0);
        const day = chapter.day - ago / DAY_MS;
        // The page itself shows it, and tells it.
        if (chapter.day - day < APART) break;
        if (day - before.day < APART) continue;
        moments.push({ day, kind: "moment", jar: earlier(jar, ago), tiding, words: "" });
        told.add(newsOf(tiding));
        break;
      }
    }
    chapter.tiding = fresh.find(({ tiding }) => !told.has(newsOf(tiding)))?.tiding;
    if (chapter.tiding) told.add(newsOf(chapter.tiding));
  }
  const kept = [...chapters, ...moments].sort((a, b) => a.day - b.day);
  // The first page and today always have their place. Of the others, the one goes first that shows least that its neighbours don't.
  while (kept.length > 2) {
    const shows = kept.map(({ jar, tiding, words }, i) => {
      if (i === 0 || i === kept.length - 1) return Infinity;
      const own = Math.min(differenceOf(kept[i - 1]!.jar, jar), differenceOf(jar, kept[i + 1]!.jar));
      return own < SAME && !words ? 0 : own + ((tiding && isEvent(tiding)) || words ? HAPPENS : 0);
    });
    const least = Math.min(...shows);
    if (kept.length <= MOST_CHAPTERS && least > 0) break;
    kept.splice(shows.indexOf(least), 1);
  }
  return kept;
}
