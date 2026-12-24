import { Vector3, type Scene } from "three";
import { landscapeOf, type Landscape } from "../../landscape";
import { askCalm } from "../../render/calm";
import { createFindsView } from "../../render/finds";
import type { ItemsView } from "../../render/items";
import { live, type Climate, type Find } from "../../sim/finds";
import type { Lately } from "../../sim/draws";
import { whatGrew, type Change, type Grown } from "../../sim/grown";
import { DAY_MS } from "../../sim/growth";
import { createRandom, deriveSeed } from "../../sim/random";
import type { SeasonName } from "../../sim/season";
import type { JarState } from "../../sim/state";
import { asTold, findNewsOf, fitsSeason, isNews, newsOf, said, sayNews } from "../findWords";
import type { Notice, Sight } from "../notice";
import { NOW, RESTS, type Extra } from "./extra";

/** Something that came by itself while the player was away. */
export interface Came {
  find: Find;
  /** Lets it come up. */
  show(): void;
  sight: Sight;
}

/** What may happen in each group of landscapes. */
const CLIMATES: Record<string, Climate> = {
  Woods: { mushrooms: 4, shoot: 3, leaves: 3, acorn: 1, snail: 1 },
  "Meadows and gardens": { flower: 4, shoot: 3, leaves: 2, mushrooms: 1, snail: 2 },
  "Dry places": { bloom: 5, shoot: 3 },
  "Mountains and moors": { flower: 2, shoot: 3, leaves: 1, mushrooms: 1, snail: 1 },
  Coasts: { shell: 4, shoot: 3, flower: 1, feather: 1, flowers: ["thrift"] },
  Water: { shoot: 3, shell: 3, snail: 1, leaves: 1 },
  Winter: { shoot: 3, cone: 2, feather: 1 },
  Night: { mushrooms: 3, shoot: 3, snail: 1 },
  Storybook: { mushrooms: 4, snail: 3, flower: 2, shoot: 2 },
  Imagined: { shoot: 3, mushrooms: 2, snail: 2, flower: 1 },
};
const ELSEWHERE: Climate = { shoot: 1 };
/** Where snow always lies, only crocuses come through it. */
const ALWAYS_SNOW: Climate = { flower: 3, cone: 2, feather: 1, flowers: ["crocus"], inSnow: true };
/** On sand far from any sea it is as in the dry places, whatever else a landscape is about. */
const DESERT = "Dry places";
/** Nothing of the land comes up in an aquarium. */
const UNDER_WATER: Climate = { shoot: 3, shell: 2, snail: 1 };

export const climateOf = ({ group, seasons, ground, comes }: Landscape): Climate =>
  comes ?? (!seasons && ground.sound === "snow" ? ALWAYS_SNOW : CLIMATES[seasons === "desert" ? DESERT : group] ?? ELSEWHERE);

/** After less than this nobody looks for a difference. */
const A_WHILE = DAY_MS / 6;
/** How often a find is named beside a plant, and how often when no plant has changed. Otherwise it is left to be discovered. */
const WITH_PLANT = 0.3;
const ALONE = 0.5;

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
  /** Called when something came, so that it is saved. */
  changed(): void;
}

/**
 * The experiment "life": while nobody looks, small things come by themselves.
 * They come up as the jar is opened, and one sentence says what the player's own plants did, or now and then what to look for.
 */
export function createLife({ state, items, scene, notice, waits, hand, season, lately, changed }: Options): Extra {
  const view = createFindsView(state, items);
  scene.add(view.group);
  const calm = askCalm();
  /** Whether the time away is over. */
  let opened = false;
  let begins = true;
  /** What came and has not been shown yet. */
  const coming: Find[] = [];
  /** How old the jar was when its plants were last spoken of. The time away is added with the first frame, after this. */
  let since = state.age;
  /** Looks for something to say, a little every frame. */
  let telling: Generator<void, void> | undefined;

  const sightOf = ({ id }: Change): Sight => {
    const size = items.extentOf(id);
    return {
      // Its middle, and from far enough away to see all of it.
      at: () => {
        const top = items.topOf(id, new Vector3());
        return top?.setY(top.y - items.extentOf(id)!.y / 2);
      },
      from: (at) => ({ azimuth: Math.atan2(at.x, at.z) }),
      distance: 1.2 + 1.7 * Math.max(size?.x ?? 0, size?.y ?? 0, size?.z ?? 0),
    };
  };

  /** Says what is new, if anything is worth a word that was not just said. */
  function* tell(fresh: readonly Find[], passed: number, away: boolean): Generator<void, void> {
    const before = said.read(state.seed);
    const last: readonly unknown[] = Array.isArray(before) ? before : [];
    const turn = Math.floor(state.age / A_WHILE);
    const grown: Grown = passed < A_WHILE ? { everything: false } : yield* whatGrew(state.items, passed, turn, (change, kind) => last.includes(newsOf(kind, change)) || !fitsSeason(change, season()));
    const { change } = grown;
    const named = createRandom(deriveSeed(state.seed, turn))() < (change || grown.everything ? WITH_PLANT : ALONE);
    const find = named ? fresh.find((one) => isNews(one, state.landscape) && !last.includes(findNewsOf(one))) : undefined;
    const line = sayNews(grown, find, state.items, away);
    if (line === undefined) return;
    const kind = state.items.find(({ id }) => id === change?.id)?.kind;
    said.keep(state.seed, [...(change && kind ? [newsOf(kind, change)] : []), ...(find ? [findNewsOf(find)] : [])]);
    const sights: Sight[] = change ? [sightOf(change)] : [];
    if (find) sights.push({ at: () => view.placeOf(find), from: () => ({ azimuth: view.sideOf(find) }) });
    notice.say(line, sights);
  }

  return {
    step({ seconds, watching }) {
      // The jar of long ago had none of this yet.
      view.group.visible = !watching;
      if (watching) return RESTS;
      const climate = state.soil.vessel.water === undefined ? climateOf(landscapeOf(state.landscape)) : UNDER_WATER;
      const came = live(state, climate, items.water, lately?.(), begins, season());
      begins = false;
      view.show();
      if (came.length > 0) coming.push(...came);
      if (came.length > 0 && (!calm.matches || waits())) view.hold(came);
      const handed = hand?.(
        came.map((find) => ({
          find,
          show: () => view.welcome([find], 0),
          sight: { at: () => view.placeOf(find), from: () => ({ azimuth: view.sideOf(find) }) },
        })),
      );
      if (handed) {
        coming.length = 0;
        since = state.age;
        opened = true;
        changed();
      }
      if (waits()) return view.step(seconds) ? NOW : RESTS;
      const news = asTold(coming.splice(0));
      if (news.length > 0 && !calm.matches) view.welcome(news);
      const passed = state.age - since;
      if (news.length > 0 || passed >= A_WHILE) {
        telling = tell(news, passed, !opened);
        if (passed >= A_WHILE) since = state.age;
        // Saved now, or the same would be said again at the next visit.
        changed();
      }
      opened = true;
      if (telling?.next().done) telling = undefined;
      return view.step(seconds) || telling || news.length > 0 ? NOW : RESTS;
    },
  };
}
