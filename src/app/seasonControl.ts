import { middleOf, SEASONS, type SeasonName } from "../render/seasons";

export interface SeasonControl {
  /** Where in the year the light should show the jar, from 0 for spring up to 4. */
  readonly year: number;
  /** Moves on towards the chosen season. Returns whether it is on its way. */
  step(seconds: number): boolean;
  /** Shows the buttons only for a landscape where the year passes. */
  offer(there: boolean): void;
}

const KEY = "terrarium.seasons";
/** The seasons of this many jars are remembered, the latest chosen last. */
const MOST = 60;
/** How long it takes from one season to the next. */
const SECONDS = 5;

type Store = Pick<Storage, "getItem" | "setItem">;

/**
 * Four quiet buttons, one for each season. The choice is remembered on this
 * computer and not with the jar, because it only changes how the jar is seen.
 * It holds for this jar alone, known by its seed, so that no other jar is
 * found under snow.
 */
export function createSeasonControl(getStore: () => Store, seed: number, still: () => boolean): SeasonControl {
  const group = document.querySelector<HTMLElement>("#season")!;
  const buttons = SEASONS.map((season) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = season[0]!.toUpperCase() + season.slice(1);
    button.addEventListener("click", () => choose(season));
    group.append(button);
    return button;
  });
  let year = middleOf(rememberedSeason(getStore, seed));
  let from = year;
  let way = 0;
  let gone = 1;
  show(year);

  function choose(season: SeasonName) {
    from = year;
    way = shortest(year, middleOf(season));
    gone = 0;
    show(middleOf(season));
    rememberSeason(getStore, seed, season);
  }
  function show(chosen: number) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === chosen)));
  }

  return {
    get year() {
      return year;
    },
    step(seconds) {
      if (gone === 1) return false;
      gone = still() || way === 0 ? 1 : Math.min(gone + seconds / (SECONDS * Math.max(Math.abs(way), 0.5)), 1);
      year = (from + way * gone * gone * (3 - 2 * gone) + 4) % 4;
      // Exactly there, so that summer is the landscape as it was made.
      if (gone === 1) year = Math.round(year) % 4;
      return true;
    },
    offer(there) {
      group.hidden = !there;
    },
  };
}

/** The shorter way round the year, and onwards when both are as long. */
export function shortest(from: number, to: number): number {
  const on = (((to - from) % 4) + 4) % 4;
  return on > 2 ? on - 4 : on;
}

type Choices = [seed: number, season: SeasonName][];

function readChoices(getStore: () => Store): Choices {
  try {
    const kept: unknown = JSON.parse(getStore().getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one): one is Choices[number] => Array.isArray(one) && SEASONS.includes(one[1])) : [];
  } catch {
    return [];
  }
}

export const rememberedSeason = (getStore: () => Store, seed: number): SeasonName =>
  readChoices(getStore).find(([jar]) => jar === seed)?.[1] ?? "summer";

export function rememberSeason(getStore: () => Store, seed: number, season: SeasonName): void {
  const others = readChoices(getStore).filter(([jar]) => jar !== seed);
  try {
    getStore().setItem(KEY, JSON.stringify([...others, [seed, season]].slice(-MOST)));
  } catch {
    // It still holds for this visit.
  }
}
