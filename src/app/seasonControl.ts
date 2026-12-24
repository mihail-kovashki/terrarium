import type { Landscape } from "../landscape";
import { hasSeasons, middleOf, seasonSays, SEASONS, type SeasonName } from "../render/seasons";
import { smooth } from "../sim/math";
import { keep, readKeptJson, type GetStore } from "./kept";

export interface SeasonControl {
  /** Where in the year the light should show the jar, from 0 for spring up to 4. */
  readonly year: number;
  /** The season it is by now. It changes when the jar is halfway to the next one. */
  readonly season: SeasonName;
  /** Moves on towards the chosen season. Returns whether it is on its way. */
  step(seconds: number): boolean;
  /** Shows the buttons only for a landscape where the year passes, and says what each season brings there. */
  offer(look: Landscape): void;
}

const KEY = "terrarium.seasons";
/** The seasons of this many jars are remembered, the latest chosen last. */
const MOST = 60;
/** How long it takes from one season to the next. */
const SECONDS = 5;

/**
 * Four quiet buttons, one for each season. The choice is remembered on this
 * computer and not with the jar, because it only changes how the jar is seen.
 * It holds for this jar alone, known by its seed, so that no other jar is
 * found under snow.
 */
export function createSeasonControl(getStore: GetStore, seed: number, still: () => boolean): SeasonControl {
  const group = document.querySelector<HTMLElement>("#season")!;
  const buttons = SEASONS.map((season) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = season[0]!.toUpperCase() + season.slice(1);
    button.addEventListener("click", () => choose(season));
    group.append(button);
    return button;
  });
  const line = document.createElement("small");
  line.setAttribute("role", "status");
  group.append(line);
  let offered: Landscape["seasons"] | "unknown" = "unknown";
  let says = [] as string[];
  let year = middleOf(rememberedSeason(getStore, seed));
  let season = SEASONS[year]!;
  let chosen = season;
  let from = year;
  let way = 0;
  let gone = 1;
  show(year);

  function choose(next: SeasonName) {
    chosen = next;
    from = year;
    way = shortest(year, middleOf(next));
    gone = 0;
    show(middleOf(next));
    rememberSeason(getStore, seed, next);
  }
  function show(chosen: number) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === chosen)));
    line.textContent = says[chosen] ?? "";
    line.hidden = !line.textContent;
  }

  return {
    get year() {
      return year;
    },
    get season() {
      return season;
    },
    step(seconds) {
      if (gone === 1) return false;
      gone = still() || way === 0 ? 1 : Math.min(gone + seconds / (SECONDS * Math.max(Math.abs(way), 0.5)), 1);
      if (gone >= 0.5) season = chosen;
      year = (from + way * smooth(gone) + 4) % 4;
      // Exactly there, so that summer is the landscape as it was made.
      if (gone === 1) year = Math.round(year) % 4;
      return true;
    },
    offer(look) {
      // It is asked for every picture while one season turns into another.
      if (look.seasons === offered) return;
      offered = look.seasons;
      group.hidden = !hasSeasons(look);
      says = SEASONS.map((season) => seasonSays(look, season));
      buttons.forEach((button, i) => (button.title = says[i]!));
      show(buttons.findIndex((button) => button.getAttribute("aria-pressed") === "true"));
    },
  };
}

/** The shorter way round the year, and onwards when both are as long. */
export function shortest(from: number, to: number): number {
  const on = (((to - from) % 4) + 4) % 4;
  return on > 2 ? on - 4 : on;
}

type Choices = [seed: number, season: SeasonName][];

function readChoices(getStore: GetStore): Choices {
  const kept = readKeptJson(KEY, getStore);
  return Array.isArray(kept) ? kept.filter((one): one is Choices[number] => Array.isArray(one) && SEASONS.includes(one[1])) : [];
}

export const rememberedSeason = (getStore: GetStore, seed: number): SeasonName =>
  readChoices(getStore).find(([jar]) => jar === seed)?.[1] ?? "summer";

export function rememberSeason(getStore: GetStore, seed: number, season: SeasonName): void {
  const others = readChoices(getStore).filter(([jar]) => jar !== seed);
  keep(KEY, JSON.stringify([...others, [seed, season]].slice(-MOST)), getStore);
}
