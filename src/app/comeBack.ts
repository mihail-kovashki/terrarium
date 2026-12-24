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
import { tidings, type Tiding } from "../sim/tidings";
import type { Came } from "./extras/life";
import { findNewsOf, said } from "./findWords";
import { hourOf } from "./hourControl";
import type { MomentSounds } from "./momentSounds";
import type { Notice, Sight } from "./notice";
import { sayFind, sayTiding } from "./tidingWords";

/** After less time away than this, nothing has changed that anybody could see. */
const AWAY_MS = 60 * 60_000;
/** From here on the time that was missed passes over the jar, and something is told. Before, the plants only grow. */
const PLAYS_MS = DAY_MS / 6;
/** The jar stands as it was left for a moment, so that it is seen before anything changes. */
const REST_S = { short: 0.7, long: 1.3 } as const;
const GROWS_S = 3.6;
/** How long the days take to pass: so much, and so much more for each. */
const PASS_S = { least: 3.4, day: 0.85, most: 9.5 } as const;
/** More nights than this are not told apart, and would only flicker. */
const MOST_NIGHTS = 6;
/** Time to read, and to look, before it goes back. */
const READ_S = 4.8;
const BACK_S = 2.6;
/** A slow computer shows fewer steps on the way and takes no longer. One long wait, as for the first picture, does not swallow the show. */
const LONGEST_S = 0.5;
/** Time each frame for finding out what to tell, in milliseconds. */
const FRAME_BUDGET = 6;

/** How much it is worth telling what came by itself, beside what `tidings` says of plants. */
const FIND_WORTH: Record<FindName, number> = { bloom: 6, mushrooms: 4, flower: 4, shoot: 4, snail: 3.6, acorn: 3.6, leaves: 2 };

/** How much less it is worth when it can't be seen at all. */
const HIDDEN = 4;
/** This share of the time goes into setting off, and as much into arriving. In between, the days pass evenly. */
const EASES = 0.2;
const evenly = (t: number): number => {
  const way = t < EASES ? t ** 2 / (2 * EASES) : t > 1 - EASES ? 1 - EASES - (1 - t) ** 2 / (2 * EASES) : t - EASES / 2;
  return way / (1 - EASES);
};

interface Options {
  state: JarState;
  items: ItemsView;
  orbit: OrbitCamera;
  notice: Notice;
  /** How long the player was away when the page opened, in milliseconds. */
  away: number;
  /** Whether the player wants less movement. The jar is then simply there as it is now. */
  calm(): boolean;
  season(): SeasonName;
  /** Shows the light of another hour, or that of now again. Without it, no nights pass. */
  light?: ((hour: number | undefined) => void) | undefined;
  /** What the nights sound like as they pass. */
  heard?: Pick<MomentSounds, "nightsAhead" | "nightsPass"> | undefined;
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
}

interface Run {
  /** Nothing moves for players who want it so. The jar is as it is now, and only the sentence is said. */
  still: boolean;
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
  /** Ends what is heard of the nights. */
  hush: (() => void) | undefined;
}

/**
 * The experiment "return", as docs/COMING-BACK.md describes it: the jar opens as
 * it was left, the days that were missed pass over it while the view leans in,
 * and one sentence tells what is seen there. Then it goes back. Only the drawing
 * waits. Whatever the player does ends it at once.
 */
export function createComeBack({ state, items, orbit, notice, away, calm, season, light, heard }: Options) {
  let run: Run | undefined;

  const begin = (gone: number) => {
    const [long, still] = [gone >= PLAYS_MS, calm()];
    if (run || gone < AWAY_MS || (still && !long) || state.items.length === 0) return;
    const passes = long ? Math.min(PASS_S.least + (PASS_S.day * gone) / DAY_MS, PASS_S.most) : GROWS_S;
    run = { still, long, left: Date.now() - gone, away: gone, age: state.age, passes, seconds: 0, last: undefined, came: undefined, picking: undefined, story: undefined, leans: false, arrived: false, hush: undefined };
    if (still) return;
    items.comeBack(0);
    if (!long) return;
    document.body.classList.add("returning");
    heard?.nightsAhead();
  };

  /** The hour of the jar's day at this part of the way. Beyond some nights, whole days are left out. */
  const hourAt = ({ left, away: gone }: Run, part: number): number => {
    const days = Math.floor(gone / DAY_MS);
    const shown = gone - Math.max(days - MOST_NIGHTS, 0) * DAY_MS;
    return (hourOf(new Date(left)) + (part * shown) / (DAY_MS / 24)) % 24;
  };

  const arrive = (one: Run) => {
    if (one.arrived) return;
    one.arrived = true;
    one.hush?.();
    items.comeBack();
    if (!one.still) for (const { show } of one.came?.splice(0) ?? []) show();
    if (one.long && !one.still) light?.(undefined);
    if (!one.story) return;
    said.keep(state.seed, [one.story.news]);
    notice.say(one.story.line, [one.story.sight]);
  };

  /** Ends it. The view goes back to where the player stood, or stays where it is when they take it in hand. */
  const stop = (stays: boolean) => {
    const one = run;
    if (!one) return;
    arrive(one);
    run = undefined;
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
    const before = said.read(state.seed);
    const last: readonly unknown[] = Array.isArray(before) ? before : [];
    const newsOf = ({ did }: Tiding, kind: string) => `${kind} ${did}`;
    const chance = (find: Find) => createRandom(deriveSeed(find.seed, turn))();
    const jar: Extent[] = [];
    for (const item of state.items) {
      jar.push(extentOf(item));
      yield;
    }
    const plants = yield* tidings(state.items, items.lying.ground, passed, turn, season(), (tiding, kind) => last.includes(newsOf(tiding, kind)));
    const told = [
      ...plants.map(({ tiding, worth }) => ({
        worth,
        see: () => sightOf(tiding, jar),
        line: () => sayTiding(tiding, state.items, now),
        news: () => newsOf(tiding, state.items.find(({ id }) => id === tiding.id)!.kind),
      })),
      ...(one.came ?? []).flatMap(({ find, sight }) => {
        const at = sight.at();
        if (!at) return [];
        return {
          worth: FIND_WORTH[find.what] + chance(find) - (last.includes(findNewsOf(find)) ? 5 : 0),
          see: () => sightOn(at.clone().setY(at.y + 0.08), 0.12, find.what === "bloom" ? [find.by] : [], jar),
          line: () => sayFind(find, state.items, state.age - find.born, now),
          news: () => findNewsOf(find),
        };
      }),
    ].sort((a, b) => b.worth - a.worth);
    // What is hidden behind something else is worth less, however good it is.
    let best: { worth: number; story: Story } | undefined;
    for (const { worth, see, line, news } of told.slice(0, 8)) {
      const { sight, covered } = see();
      const seen = worth - covered * HIDDEN;
      if (!best || seen > best.worth) best = { worth: seen, story: { line: line(), news: news(), sight } };
      yield;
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
      if (!one) return false;
      const rest = one.long ? REST_S.long : REST_S.short;
      const first = one.last === undefined;
      one.seconds += Math.min((now - (one.last ?? now)) / 1000, LONGEST_S);
      one.last = now;
      if (one.long) {
        // What came by itself is handed over after the first of these.
        if (first && !one.still) light?.(hourAt(one, 0));
        if (!first && !one.leans && !one.story) {
          one.picking ??= pick(one);
          const started = performance.now();
          let result: IteratorResult<void, Story | undefined> | undefined;
          do result = one.picking.next();
          while (!result.done && performance.now() - started < FRAME_BUDGET);
          // Nothing moves before it is known where to.
          if (!result.done) one.seconds = Math.min(one.seconds, rest);
          else if (result.value) one.story = result.value;
          if (one.still && result.done) stop(false);
        }
        if (one.still) return false;
        if (one.story && !one.leans && one.seconds >= rest) lean(one, one.story.sight);
      }
      const part = Math.min(Math.max((one.seconds - rest) / one.passes, 0), 1);
      if (part < 1) {
        const t = one.long ? evenly(part) : smooth(part);
        // After longer than it takes to grow up, all of that would be over in the first moment.
        items.comeBack(t, one.long && one.away <= MATURE_MS);
        if (one.long && part > 0) {
          one.hush ??= heard?.nightsPass(one.passes);
          light?.(hourAt(one, t));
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
