import type { Scene } from "three";
import { landscapeOf, type Landscape } from "../../landscape";
import { askCalm } from "../../render/calm";
import { createFindsView } from "../../render/finds";
import { createGlint } from "../../render/glint";
import type { ItemsView } from "../../render/items";
import { isAhead, live, MOST_UNANNOUNCED, openBuds, promise, type Climate, type Find } from "../../sim/finds";
import type { Lately } from "../../sim/draws";
import { whatGrew, type Grown } from "../../sim/grown";
import { DAY_MS } from "../../sim/growth";
import { createRandom, deriveSeed } from "../../sim/random";
import type { SeasonName } from "../../sim/season";
import type { JarState } from "../../sim/state";
import { asTold, findNewsOf, fitsSeason, isNews, isStale, newsOf, REMEMBERS, said, sayNews } from "../findWords";
import type { Notice, Sight } from "../notice";
import { sightOf } from "../sights";
import { NOW, RESTS, type Extra } from "./extra";

/** Something that came by itself while the player was away. */
export interface Came {
  find: Find;
  /** Whether its bud was there already when the player left. */
  opened: boolean;
  /** Lets it come up. */
  show(): void;
  sight: Sight;
}

/** What may happen in each group of landscapes. */
const CLIMATES: Record<string, Climate> = {
  Woods: { mushrooms: 4, shoot: 3, leaves: 3, acorn: 1, snail: 1, ahead: { flower: 3, chrysalis: 1.5 } },
  "Meadows and gardens": { flower: 4, shoot: 3, leaves: 2, mushrooms: 1, snail: 2, ahead: { chrysalis: 2 } },
  "Dry places": { bloom: 5, shoot: 3, ahead: { flower: 2 }, flowers: ["poppy"] },
  "Mountains and moors": { flower: 2, shoot: 3, leaves: 1, mushrooms: 1, snail: 1, ahead: { chrysalis: 1 } },
  Coasts: { shell: 4, shoot: 3, flower: 1, feather: 1, flowers: ["thrift"] },
  Water: { shoot: 3, shell: 3, snail: 1, leaves: 1, ahead: { flower: 3, clam: 2 } },
  Winter: { shoot: 3, cone: 2, feather: 1, ahead: { flower: 3 }, flowers: ["crocus"], inSnow: true },
  Night: { mushrooms: 3, shoot: 3, snail: 1, ahead: { flower: 1 } },
  Storybook: { mushrooms: 4, snail: 3, flower: 2, shoot: 2, ahead: { chrysalis: 2 } },
  Imagined: { shoot: 3, mushrooms: 2, snail: 2, flower: 1 },
};
const ELSEWHERE: Climate = { shoot: 1 };
/** Where snow always lies, only crocuses come through it. */
const ALWAYS_SNOW: Climate = { flower: 3, cone: 2, feather: 1, flowers: ["crocus"], inSnow: true };
/** On sand far from any sea it is as in the dry places, whatever else a landscape is about. */
const DESERT = "Dry places";
/** Nothing of the land comes up in an aquarium. */
const UNDER_WATER: Climate = { shoot: 3, shell: 2, snail: 1, ahead: { clam: 3 } };

export const climateOf = ({ group, seasons, ground, comes }: Landscape): Climate =>
  comes ?? (!seasons && ground.sound === "snow" ? ALWAYS_SNOW : CLIMATES[seasons === "desert" ? DESERT : group] ?? ELSEWHERE);

/** Where the player's winter brings snow, and something that comes through it. */
const SNOWS: ReadonlySet<Landscape["seasons"]> = new Set(["woodland", "meadow", "heights"]);

/** What can be about to happen in a season. In winter the tip of a crocus stands in the snow, as it does before any spring. */
export const aheadIn = (climate: Climate, { seasons }: Landscape, season: SeasonName): Climate =>
  season === "winter" && SNOWS.has(seasons) ? { ...climate, ahead: { ...climate.ahead, flower: 3 }, flowers: ["crocus"], inSnow: true } : climate;

/** After less than this nobody looks for a difference. */
const A_WHILE = DAY_MS / 6;
/** How often a find is named beside a plant, and how often when no plant has changed. Otherwise it is left to be discovered. */
const WITH_PLANT = 0.3;
const ALONE = 0.5;
/** A jar that was only just begun has nothing on its way yet, or a bud would come up among the first things the player puts there. */
const SETTLED = 2 * 60_000;
/** When there was no room for a bud, or it was covered, another is looked for after this long. */
const LOOKS_AGAIN = 30_000;

interface Options {
  state: JarState;
  items: ItemsView;
  scene: Scene;
  notice: Notice;
  /** Whether the plants are still growing to today. What came by itself waits for them. */
  waits(): boolean;
  /** Takes over what came while the player was away, to show and to tell it. Returns whether it does. */
  hand?: ((came: readonly Came[]) => boolean) | undefined;
  season(): SeasonName;
  /** What the player did of late, when that and what they built decide what comes. */
  lately?: (() => Lately) | undefined;
  /** Whether one thing is always about to happen, and can be seen beforehand. */
  soon: boolean;
  /** Called when something came, so that it is saved. */
  changed(): void;
}

/**
 * The experiment "life": while nobody looks, small things come by themselves.
 * They come up as the jar is opened, and one sentence says what the player's own plants did, or now and then what to look for.
 */
export function createLife({ state, items, scene, notice, waits, hand, season, lately, soon, changed }: Options): Extra {
  const view = createFindsView(state, items, soon);
  scene.add(view.group);
  const glint = soon ? createGlint() : undefined;
  if (glint) scene.add(glint.points);
  const calm = askCalm();
  /** Whether the time away is over. */
  let arrived = false;
  let begins = true;
  /** What came and has not been shown yet. */
  const coming: Find[] = [];
  /** How old the jar was when its plants were last spoken of. The time away is added with the first frame, after this. */
  let since = state.age;
  /** How old the jar is when something new is put on its way at the earliest. */
  let next = SETTLED;
  /** What was put on its way and does not show yet. */
  let bud: Find | undefined;
  /** Looks for something to say, a little every frame. */
  let telling: Generator<void, void> | undefined;

  /** Says what is new, if anything is worth a word that was not just said. */
  function* tell(fresh: readonly Find[], passed: number, away: boolean): Generator<void, void> {
    const before = said.read(state.seed);
    const last: readonly unknown[] = Array.isArray(before) ? before : [];
    const turn = Math.floor(state.age / A_WHILE);
    const grown: Grown = passed < A_WHILE ? { everything: false } : yield* whatGrew(state.items, passed, turn, (change, kind) => isStale(newsOf(kind, change), last) || !fitsSeason(change, season()));
    const { change } = grown;
    const named = createRandom(deriveSeed(state.seed, turn))() < (change || grown.everything ? WITH_PLANT : ALONE);
    const find = named ? fresh.find((one) => isNews(one, state.landscape) && !isStale(findNewsOf(one, state.items), last)) : undefined;
    const line = sayNews(grown, find, state.items, away);
    if (line === undefined) return;
    const kind = state.items.find(({ id }) => id === change?.id)?.kind;
    said.keep(state.seed, [...(change && kind ? [newsOf(kind, change)] : []), ...(find ? [findNewsOf(find, state.items)] : []), ...last].slice(0, REMEMBERS));
    const sights: Sight[] = change ? [sightOf(items, change.id)] : [];
    if (find) sights.push({ at: () => view.placeOf(find), from: () => ({ azimuth: view.sideOf(find) }) });
    notice.say(line, sights);
  }

  return {
    step({ now, seconds, watching, quiet, awake, busy }) {
      // The jar of long ago had none of this yet.
      view.group.visible = !watching;
      if (watching) return RESTS;
      const landscape = landscapeOf(state.landscape);
      const climate = state.soil.vessel.water === undefined ? climateOf(landscape) : UNDER_WATER;
      const buds = soon ? openBuds(state) : [];
      const others = live(state, climate, items.water, lately?.(), begins, season(), soon ? MOST_UNANNOUNCED : undefined);
      begins = false;
      // What it stood beside may be gone.
      const opened = buds.filter((find) => state.finds.includes(find));
      const came = [...opened, ...others];
      view.show();
      view.fromBuds(opened);
      if (came.length > 0) coming.push(...came);
      if (came.length > 0 && (!calm.matches || waits())) view.hold(came);
      const handed = hand?.(
        came.map((find) => ({
          find,
          opened: opened.includes(find),
          show: () => view.welcome([find], 0),
          sight: { at: () => view.placeOf(find), from: () => ({ azimuth: view.sideOf(find) }) },
        })),
      );
      if (handed) {
        coming.length = 0;
        since = state.age;
        arrived = true;
        changed();
      }
      if (soon && state.age >= next) {
        next = state.age + LOOKS_AGAIN;
        // One more mushroom is no news in a fairy ring, and nothing to wait for.
        const may = aheadIn(climate, landscape, season());
        const find = promise(state, isNews({ what: "mushrooms" }, state.landscape) ? may : { ...may, mushrooms: 0 }, items.water, season(), lately?.(), view.covered);
        view.show();
        if (find) {
          view.hold([find]);
          bud = find;
          changed();
        }
      }
      if (waits()) return view.step(seconds) ? NOW : RESTS;
      // It is settled at once, however short the visit is, but only shows after what was to be seen first.
      if (bud) view.welcome([bud], calm.matches ? -Infinity : 0);
      bud = undefined;
      const news = asTold(coming.splice(0));
      if (news.length > 0 && !calm.matches) view.welcome(news);
      const passed = state.age - since;
      if (news.length > 0 || passed >= A_WHILE) {
        telling = tell(news, passed, !arrived);
        if (passed >= A_WHILE) since = state.age;
        // Saved now, or the same would be said again at the next visit.
        changed();
      }
      arrived = true;
      if (telling?.next().done) telling = undefined;
      const moves = view.step(seconds) || telling || news.length > 0;
      const waiting = moves || busy ? undefined : state.finds.find((find) => isAhead(find, state.age) && !view.covered(find));
      const shines = glint?.step(now, seconds, quiet, awake, waiting && view.placeOf(waiting));
      return moves ? NOW : shines ?? RESTS;
    },
  };
}
