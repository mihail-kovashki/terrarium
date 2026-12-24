import { rememberedSeason, rememberSeason } from "../app/seasonControl";
import { SEASONS, type SeasonName } from "../sim/season";
import { smooth } from "../sim/math";
import { HABITS, type TreeKind } from "../sim/bonsai/kinds";
import type { Bonsai } from "../sim/bonsai/keep";

/** How long one season takes to become the next, and the whole way however far it is, in seconds. */
const SECONDS = 4;
const LONGEST = 8;

/** What there is to see, and what growers do then. The tree answers a cut by its season, and none is a wrong one. */
const SAYS: Record<SeasonName, string> = {
  spring: "Young leaves. A cut is answered within a day or two",
  summer: "The time for clipping: shoots come short, with small leaves",
  autumn: "Leaves turn and fall. The tree gets sleepy and takes a week to answer",
  winter: "Every branch can be seen. A big cut now wakes buds far back",
};

const OF_PINE: Record<SeasonName, string> = {
  spring: "Candles stand on every tip. Shorten them, and the pads get dense",
  summer: "The candles have opened. A cut now brings a second set, with short needles",
  autumn: "The tree gets sleepy, and takes ten days to answer",
  winter: "It keeps its needles, and the snow lies on them. A good time to look at its branches",
};
const OF_CHERRY: Record<SeasonName, string> = {
  spring: "It flowers before its leaves have grown. Short twigs carry the most",
  summer: "The time for clipping: short shoots set flower buds, in about five weeks",
  autumn: "Leaves turn and fall. The buds for spring are on the twigs, and go with every cut",
  winter: "Red buds wait on the bare twigs. A big cut now brings strong shoots with hardly a flower",
};
export const saysOf = (kind: TreeKind): Record<SeasonName, string> => (HABITS[kind].flowers ? OF_CHERRY : HABITS[kind].wakens ? SAYS : OF_PINE);

const getStore = () => window.localStorage;
type Which = Pick<Bonsai, "kind" | "id">;
/** Where in the year a tree stands, from 0 for spring to 4. One that is the same all year stands in summer. */
export const yearOf = ({ kind, id }: Which): number => (HABITS[kind].seasons ? SEASONS.indexOf(rememberedSeason(getStore, id)) : SEASONS.indexOf("summer"));

/**
 * Four buttons, as a jar has them, and for the same reasons: the player chooses the season, it is summer until they
 * do, and the choice is kept beside the tree. Here the year only ever goes on, because leaves do not fall upwards.
 */
export function createSeasons(still: () => boolean, chosen: (season: SeasonName) => void) {
  const group = document.querySelector<HTMLElement>("#season")!;
  let tree: Which = { kind: "elm", id: 0 };
  let year = 1;
  let way: { from: number; long: number; gone: number } | undefined;
  let season: SeasonName = "summer";
  const press = () => buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(SEASONS[i] === season)));
  const buttons = SEASONS.map((name, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name[0]!.toUpperCase() + name.slice(1);
    button.addEventListener("click", () => {
      way = { from: year, long: (i - year + 4) % 4, gone: 0 };
      season = name;
      rememberSeason(getStore, tree.id, name);
      press();
      chosen(name);
    });
    group.append(button);
    return button;
  });

  return {
    /** Another tree came, with a season of its own. */
    follow(next: Which): void {
      tree = next;
      year = yearOf(tree);
      season = SEASONS[year]!;
      way = undefined;
      group.hidden = !HABITS[tree.kind].seasons;
      buttons.forEach((button, i) => (button.title = saysOf(tree.kind)[SEASONS[i]!]));
      press();
    },
    get year() {
      return year;
    },
    /** The season by which the tree answers, if it has any. */
    get season(): SeasonName | undefined {
      return HABITS[tree.kind].seasons ? season : undefined;
    },
    /** Moves the year on, and returns whether it did. */
    step(seconds: number): boolean {
      if (!way) return false;
      const { from, long } = way;
      way.gone = still() || long === 0 ? 1 : Math.min(way.gone + seconds / Math.min(SECONDS * Math.max(long, 0.5), LONGEST), 1);
      year = (from + long * smooth(way.gone)) % 4;
      if (way.gone === 1) {
        year = SEASONS.indexOf(season);
        way = undefined;
      }
      return true;
    },
  };
}
