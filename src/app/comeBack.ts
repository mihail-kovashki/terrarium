import { Vector3 } from "three";
import type { ItemsView } from "../render/items";
import type { OrbitCamera } from "../render/camera";
import type { Find, FindName } from "../sim/finds";
import { groundHeight } from "../sim/ground";
import { DAY_MS, looksAge, MATURE_MS } from "../sim/growth";
import type { Item } from "../sim/items";
import { lerp, smooth } from "../sim/math";
import { createRandom, deriveSeed } from "../sim/random";
import type { SeasonName } from "../sim/season";
import { itemShape } from "../sim/shapes";
import type { JarState, View } from "../sim/state";
import { lessFor, tidings, type Tiding } from "../sim/tidings";
import type { Came } from "./extras/life";
import { findNewsOf, isNews, openedWords, REMEMBERS } from "./findWords";
import { hourOf } from "./hourControl";
import type { MomentSounds } from "./momentSounds";
import { keptPerJar } from "./kept";
import type { Notice, Sight } from "./notice";
import { hourAt, passesFor, sinceLight } from "./passing";
import { sayFind, sayTiding, sentence } from "./tidingWords";

/** After less time away than this, nothing has changed that anybody could see. */
const AWAY_MS = 60 * 60_000;
/** From here on the time that was missed passes over the jar, and something is told. Before, the plants only grow. */
const PLAYS_MS = DAY_MS / 6;
/** The jar stands as it was left for a moment, so that it is seen before anything changes. */
const REST_S = { short: 0.7, long: 1.3 } as const;
const GROWS_S = 3.6;
/** Who wants less movement sees the jar of then turn into that of now, and nothing in it moves. `.then` in the style sheet takes as long. */
const FADE_S = 2.4;
/** Something is told once a day at most, and the same again after three, and after as many visits as `REMEMBERS` says. In between, the time only passes, and nothing is in the way. */
const TELLS_MS = (DAY_MS * 5) / 6;
const AGAIN_MS = 3 * DAY_MS;
/** Time to read, and to look, before it goes back. */
const READ_S = 4.8;
const BACK_S = 2.6;
/** In the evening, what is told is shown in the last light of the day. Then night falls in this time, or sooner for whoever goes on. */
const DUSK_S = { slow: 6, quick: 2.5 } as const;
/** A slow computer shows fewer steps on the way and takes no longer. One long wait, as for the first picture, does not swallow the show. */
const LONGEST_S = 0.5;
/** Time each frame for finding out what to tell, in milliseconds. */
const FRAME_BUDGET = 6;

/** How much it is worth telling what came by itself, beside what `tidings` says of plants. */
const FIND_WORTH: Record<FindName, number> = { bloom: 6, mushrooms: 3.4, flower: 4, shoot: 4, snail: 3.6, shell: 3.6, cone: 3.6, feather: 3.6, acorn: 3.6, leaves: 2, clam: 4, chrysalis: 4, boat: 0 };
/** Whoever saw the bud wants to know. Only what the player's own plants did with each other can be better news. */
const OPENED_WORTH = 5.4;

/** How much less it is worth when it can't be seen at all. */
const HIDDEN = 4;

/** When something was last told in each jar, and when each piece of news was, in milliseconds. */
interface Told {
  at: number;
  news: Record<string, number>;
  /** What was told on each of the last visits, the latest last. Empty where nothing was. */
  visits: readonly string[];
}
const toldIn = keptPerJar("terrarium.came-back");
/** A clock that was set back counts as long ago. */
const isWithin = (at: number | undefined, ms: number): boolean => at !== undefined && Date.now() >= at && Date.now() - at < ms;
function toldOf(seed: number): Partial<Told> & Pick<Told, "news" | "visits"> {
  const kept = toldIn.read(seed) as Partial<Told> | undefined;
  return { ...kept, news: kept?.news ?? {}, visits: Array.isArray(kept?.visits) ? kept.visits : [] };
}

/** This share of the time goes into setting off, and as much into arriving. In between, the days pass evenly. */
const EASES = 0.2;
const evenly = (t: number): number => {
  const way = t < EASES ? t ** 2 / (2 * EASES) : t > 1 - EASES ? 1 - EASES - (1 - t) ** 2 / (2 * EASES) : t - EASES / 2;
  return way / (1 - EASES);
};

/** Something else that may be told, of a thing in the jar. */
export interface Hearsay {
  id: number;
  /** What it has to do with. */
  other: number;
  line: string;
  /** What it is about, so that it is not told again soon. */
  news: string;
  worth: number;
  /** Called when it was told. */
  told?(): void;
}

interface Options {
  state: JarState;
  items: ItemsView;
  orbit: OrbitCamera;
  notice: Notice;
  /** How long the player was away when the page opened, in milliseconds. */
  away: number;
  /** Whether the player wants less movement. The jar of then turns into that of now, and the view stays. */
  calm(): boolean;
  season(): SeasonName;
  /** Shows the light of another hour, or that of now again. Without it, no nights pass. */
  light?: ((hour: number | undefined) => void) | undefined;
  /** What those who live in the jar are up to. */
  folk?(): readonly Hearsay[];
  /** What the nights sound like as they pass. */
  heard?: Pick<MomentSounds, "nightsAhead" | "nightsPass"> | undefined;
  /** Draws the jar as it stands and gives back a picture of it. */
  picture(): HTMLCanvasElement;
}

interface Extent {
  item: Item;
  foot: number;
  tall: number;
  wide: number;
}

interface Seen {
  sight: Sight;
  /** How much of it is hidden, from 0 to 1. */
  covered: number;
}

/** What is told, and where it is. */
interface Story {
  line: string;
  news: string;
  sight: Sight;
  told?: (() => void) | undefined;
}

interface Run {
  /** Nothing moves for players who want it so. The jar as it was fades into how it is now. */
  still: boolean;
  /** Whether nothing is told, because something was not long ago. */
  quiet: boolean;
  /** Whether the days pass, or the plants only grow. */
  long: boolean;
  /** When the player left, and for how long. */
  left: number;
  away: number;
  /** How old the jar was then. */
  age: number;
  passes: number;
  seconds: number;
  last: number | undefined;
  came: Came[] | undefined;
  picking: Generator<void, Story | undefined> | undefined;
  story: Story | undefined;
  leans: boolean;
  arrived: boolean;
  /** For how many hours it has been dark. What is told waits in the light before that. */
  dark: number;
  /** Ends what is heard of the nights. */
  hush: (() => void) | undefined;
}

/**
 * The experiment "return", as docs/COMING-BACK.md describes it: the jar opens as
 * it was left, the days that were missed pass over it while the view leans in,
 * and one sentence tells what is seen there. Then it goes back. Only the drawing
 * waits. Whatever the player does ends it at once.
 */
export function createComeBack({ state, items, orbit, notice, away, calm, season, light, folk, heard, picture }: Options) {
  let run: Run | undefined;
  /** The jar as it was, on its way out. */
  let then: HTMLCanvasElement | undefined;

  /** The night that still has to fall, once what was told has been seen. */
  let dusk: { hours: number; waits: number; seconds: number; passed: number; last: number | undefined } | undefined;

  const begin = (gone: number) => {
    const [long, still] = [gone >= PLAYS_MS, calm()];
    if (run || gone < AWAY_MS || (still && !long) || state.items.length === 0) return;
    const quiet = isWithin(toldOf(state.seed).at, TELLS_MS);
    const passes = still ? FADE_S : long ? passesFor(gone) : GROWS_S;
    run = { still, quiet, long, left: Date.now() - gone, away: gone, age: state.age, passes, seconds: 0, last: undefined, came: undefined, picking: undefined, story: undefined, leans: false, arrived: false, dark: sinceLight(hourOf(new Date()), gone), hush: undefined };
    dusk = undefined;
    items.comeBack(0);
    if (!long || still || quiet) return;
    document.body.classList.add("returning");
    heard?.nightsAhead();
  };

  const HOUR_MS = DAY_MS / 24;
  const lightAt = ({ left, away: gone, story, dark }: Run, part: number) => light?.(hourAt(hourOf(new Date(left)), gone - (story ? dark : 0) * HOUR_MS, part));
  const hoursAgo = (hours: number) => (hourOf(new Date()) - hours + 24) % 24;
  /** Lets it get dark at last, and returns whether it still does. */
  const fall = (now: number): boolean => {
    if (!dusk) return false;
    dusk.passed += Math.min((now - (dusk.last ?? now)) / 1000, LONGEST_S);
    dusk.last = now;
    const part = Math.min(Math.max((dusk.passed - dusk.waits) / dusk.seconds, 0), 1);
    light?.(part < 1 ? hoursAgo(dusk.hours * (1 - smooth(part))) : undefined);
    if (part === 1) dusk = undefined;
    return true;
  };

  const arrive = (one: Run) => {
    if (one.arrived) return;
    one.arrived = true;
    one.hush?.();
    items.comeBack();
    for (const { show } of one.came?.splice(0) ?? []) show();
    if (one.long && !(one.story && one.dark > 0)) light?.(undefined);
    const before = toldOf(state.seed);
    const visits = [...before.visits, one.story?.news ?? ""].slice(-REMEMBERS);
    // A visit without news counts too, so that after some quiet ones an old piece of news is new again.
    if (!one.story) {
      if (one.long && !one.quiet) toldIn.keep(state.seed, { ...before, visits });
      return;
    }
    const recent = Object.entries(before.news).filter(([, at]) => isWithin(at, AGAIN_MS));
    toldIn.keep(state.seed, { at: Date.now(), news: { ...Object.fromEntries(recent), [one.story.news]: Date.now() }, visits } satisfies Told);
    one.story.told?.();
    // Whoever was taken there is looking at it already.
    const isThere = one.leans && one.seconds >= REST_S.long + one.passes;
    notice.say(one.story.line, isThere ? [] : [one.story.sight]);
  };

  /** Ends it. The view goes back to where the player stood, or stays where it is when they take it in hand. */
  const stop = (stays: boolean) => {
    const one = run;
    if (!one) return;
    arrive(one);
    run = undefined;
    if (one.story && one.dark > 0) {
      const isThrough = one.seconds >= REST_S.long + one.passes;
      light?.(hoursAgo(one.dark));
      dusk = { hours: one.dark, waits: one.still && isThrough ? READ_S : 0, seconds: isThrough ? DUSK_S.slow : DUSK_S.quick, passed: 0, last: undefined };
    }
    then?.remove();
    then = undefined;
    document.body.classList.remove("returning");
    if (stays) orbit.stay();
    else if (one.leans) orbit.travel(orbit.home(), one.seconds < REST_S.long + one.passes + READ_S ? undefined : BACK_S);
  };
  const interrupt = ({ target }: Event) => stop(target instanceof HTMLCanvasElement);
  for (const type of ["pointerdown", "keydown", "wheel"]) window.addEventListener(type, interrupt, { capture: true, passive: true });

  // A page that stayed open in another tab is come back to as well.
  let hidden: number | undefined;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      hidden = Date.now();
      stop(false);
    } else if (hidden !== undefined) begin(Date.now() - hidden);
  });
  begin(away);

  /** Where something is, how high and how wide it is today. While the days pass, it is still drawn as it was. */
  const extentOf = (item: Item): Extent => {
    const foot = groundHeight(items.lying.tops, item.x, item.z) + item.lift;
    const { positions } = itemShape(item.kind, item.seed, looksAge(item), item.model);
    let [tall, far] = [0, 0];
    for (let i = 0; i < positions.length; i += 3) {
      tall = Math.max(tall, positions[i + 1]!);
      far = Math.max(far, Math.hypot(positions[i]!, positions[i + 2]!));
    }
    return { item, foot, tall: tall * item.scale, wide: Math.min(far * 2 * item.scale, 1) };
  };

  /** From where something is seen best: near to how the player looks at the jar, with as little as possible in front of it. */
  const sightOn = (at: Vector3, size: number, own: readonly number[], jar: readonly Extent[]): Seen => {
    const home = orbit.home();
    const distance = Math.min(Math.max(1.35 + 1.5 * size, 1.6), Math.max(home.distance * 0.8, 1.6));
    const others = jar.filter(({ item }) => !own.includes(item.id));
    const covers = (polar: number, azimuth: number): number => {
      const [up, out] = [Math.cos(polar), Math.sin(polar)];
      let covered = 0;
      for (const side of [-0.35, 0, 0.35]) {
        const [x, z] = [at.x + Math.cos(azimuth) * side * size, at.z - Math.sin(azimuth) * side * size];
        for (let way = 0.06; way < distance; way += 0.08) {
          const [px, py, pz] = [x + Math.sin(azimuth) * out * way, at.y + up * way, z + Math.cos(azimuth) * out * way];
          // Leaves are thinner towards the edge and the top.
          if (!others.some(({ item, foot, tall, wide }) => py < foot + tall * 0.85 && Math.hypot(px - item.x, pz - item.z) < wide * 0.35)) continue;
          covered += 1 / 3;
          break;
        }
      }
      return covered;
    };
    let best = { azimuth: home.azimuth, polar: 1.15, cost: Infinity, covered: 1 };
    for (const polar of [Math.min(Math.max(home.polar, 1), 1.24), 0.85, 0.6]) {
      for (let i = 0; i < 15; i++) {
        const turned = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.4;
        const covered = covers(polar, home.azimuth + turned);
        // A long way round, or a look from high up, has to be worth it.
        const cost = covered + Math.abs(turned) * 0.12 + (1.24 - polar) * 0.4;
        if (cost < best.cost) best = { azimuth: home.azimuth + turned, polar, cost, covered };
      }
    }
    const { azimuth, polar, covered } = best;
    return { sight: { at: () => at.clone(), from: () => ({ azimuth, polar }), distance }, covered };
  };

  const sightOf = ({ id, other, did }: Tiding, jar: readonly Extent[]): Seen => {
    const both = jar.filter(({ item }) => item.id === id || item.id === other);
    const middle = new Vector3();
    let size = 0;
    for (const { item, foot, tall, wide } of both) {
      // Flowers are at the top.
      middle.add(new Vector3(item.x, foot + tall * (did === "flowered" ? 0.75 : 0.5), item.z).divideScalar(both.length));
      size = Math.max(size, tall, wide);
    }
    if (did === "flowered") size *= 0.7;
    if (both.length > 1) size = Math.max(size, Math.hypot(both[0]!.item.x - both[1]!.item.x, both[0]!.item.z - both[1]!.item.z) + size / 2);
    return sightOn(middle, size, both.map(({ item }) => item.id), jar);
  };

  /** Finds the one thing to tell. */
  function* pick(one: Run): Generator<void, Story | undefined> {
    const now = new Date();
    const passed = state.age - one.age;
    const turn = Math.floor(state.age / PLAYS_MS);
    const { news, visits } = toldOf(state.seed);
    const isTold = (what: string) => isWithin(news[what], AGAIN_MS) || visits.includes(what);
    const newsOf = ({ did }: Tiding, kind: string) => `${kind} ${did}`;
    const chance = (find: Find) => createRandom(deriveSeed(find.seed, turn))();
    const jar: Extent[] = [];
    for (const item of items.drawn) {
      jar.push(extentOf(item));
      yield;
    }
    const plants = yield* tidings(state.items, items.lying.ground, passed, turn, season(), (tiding, kind) => isTold(newsOf(tiding, kind)));
    const told = [
      ...(folk?.() ?? [])
        .filter(({ news }) => !isTold(news))
        .map(({ id, other, line, news, worth, told }) => ({ worth, told, see: () => sightOf({ id, other, did: "reached" }, jar), line: () => line, news: () => news })),
      ...plants.map(({ tiding, worth }) => ({
        worth,
        told: undefined,
        see: () => sightOf(tiding, jar),
        line: () => sayTiding(tiding, state.items, now),
        news: () => newsOf(tiding, state.items.find(({ id }) => id === tiding.id)!.kind),
      })),
      ...(one.came ?? []).flatMap(({ find, opened, sight }) => {
        const at = sight.at();
        if (!at || !isNews(find, state.landscape) || isTold(findNewsOf(find, state.items))) return [];
        return {
          told: undefined,
          worth: (opened ? OPENED_WORTH : FIND_WORTH[find.what]) + chance(find) - lessFor(state.age - find.born),
          see: () => sightOn(at.clone().setY(at.y + 0.08), 0.12, find.what === "bloom" ? [find.by] : [], jar),
          line: () => (opened ? sentence(openedWords(find, state.items)) : sayFind(find, state.items, state.age - find.born, now)),
          news: () => findNewsOf(find, state.items),
        };
      }),
    ].sort((a, b) => b.worth - a.worth);
    // What is hidden behind something else is worth less, however good it is.
    let best: { worth: number; story: Story } | undefined;
    for (const { worth, see, line, news, told: heard } of told.slice(0, 8)) {
      const { sight, covered } = see();
      yield;
      if (covered > 0.9) continue;
      const seen = worth - covered * HIDDEN;
      if (!best || seen > best.worth) best = { worth: seen, story: { line: line(), news: news(), sight, told: heard } };
    }
    return best?.story;
  }

  const lean = (one: Run, { at, from, distance = 1.8 }: Sight) => {
    const to = at();
    if (!to) return;
    one.leans = true;
    const view: Partial<View> = { at: { x: to.x, y: to.y, z: to.z }, distance, ...from?.(to, distance) };
    orbit.visit(view, one.passes);
  };

  /** Lets the jar as it was turn into the one of now, and then says what is told. */
  const fade = (one: Run): boolean => {
    if (one.seconds < REST_S.long) return true;
    if (!then) {
      then = picture();
      then.className = "then";
      then.addEventListener("animationend", ({ target }) => (target as HTMLElement).remove());
      document.querySelector("#scene")!.after(then);
      items.comeBack(1);
      light?.(one.story ? hoursAgo(one.dark) : undefined);
      for (const { show } of one.came?.splice(0) ?? []) show();
    }
    if (one.seconds >= REST_S.long + one.passes) stop(false);
    return true;
  };

  return {
    /** Whether the time away is still being shown. Everything else that has something to say waits. */
    get on() {
      return run !== undefined;
    },
    /** Takes over what came by itself, so that each comes up in the night in which it came. */
    take: (came: readonly Came[]): boolean => {
      if (!run?.long || run.came) return false;
      run.came = [...came].sort((a, b) => a.find.born - b.find.born);
      return true;
    },
    /** `now` is in milliseconds, as `performance.now()` counts. Returns whether plants are on their way to today. */
    step(now: number): boolean {
      const one = run;
      if (!one) return fall(now);
      const rest = one.long ? REST_S.long : REST_S.short;
      const first = one.last === undefined;
      one.seconds += Math.min((now - (one.last ?? now)) / 1000, LONGEST_S);
      one.last = now;
      if (one.long) {
        // What came by itself is handed over after the first of these.
        if (first) lightAt(one, 0);
        if (!first && !one.quiet && !one.leans && !one.story) {
          one.picking ??= pick(one);
          const started = performance.now();
          let result: IteratorResult<void, Story | undefined> | undefined;
          do result = one.picking.next();
          while (!result.done && performance.now() - started < FRAME_BUDGET);
          // Nothing moves before it is known where to.
          if (!result.done) one.seconds = Math.min(one.seconds, rest);
          else if (result.value) one.story = result.value;
          // With nothing to tell, there is nothing to make room for.
          else document.body.classList.remove("returning");
        }
        if (one.still) return fade(one);
        if (one.story && !one.leans && one.seconds >= rest) lean(one, one.story.sight);
      }
      const part = Math.min(Math.max((one.seconds - rest) / one.passes, 0), 1);
      if (part < 1) {
        const t = one.long ? evenly(part) : smooth(part);
        // After longer than it takes to grow up, all of that would be over in the first moment.
        items.comeBack(t, one.long && one.away <= MATURE_MS);
        if (one.long && part > 0) {
          if (!one.quiet) one.hush ??= heard?.nightsPass(one.passes);
          lightAt(one, t);
          const age = lerp(one.age, state.age, t);
          while (one.came?.[0] && one.came[0].find.born <= age) one.came.shift()!.show();
        }
        return true;
      }
      if (!one.long || !one.story) {
        stop(false);
        return true;
      }
      const arriving = !one.arrived;
      arrive(one);
      if (one.seconds >= rest + one.passes + READ_S) stop(false);
      return arriving;
    },
  };
}
