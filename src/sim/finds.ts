import { BLOSSOMS, oldWood, type Lately } from "./draws";
import { DAY_MS, growthAt, looksAge } from "./growth";
import { isPlant, reachOf, type Item, type ItemKind } from "./items";
import { createRandom, deriveSeed, type Random } from "./random";
import type { SeasonName } from "./season";
import { soilHeight } from "./soil";
import { SPECIES } from "./species";
import type { JarState } from "./state";
import { fromCore } from "./vessel";

/** What can happen in a jar by itself. */
export const FINDS = ["mushrooms", "shoot", "flower", "bloom", "leaves", "acorn", "snail", "shell", "cone", "feather", "clam", "chrysalis"] as const;
/** What somebody small left there, one for each step of a story. See `craft.ts` and `leafbed.ts`. They never come by chance. */
export const TRACES = ["boat", "bed"] as const;
export type FindName = (typeof FINDS)[number] | (typeof TRACES)[number];
export const isTrace = ({ what }: Pick<Find, "what">): boolean => (TRACES as readonly FindName[]).includes(what);

/** Something that came by itself. It is never in the way, and nothing the player placed changes because of it. */
export interface Find {
  what: FindName;
  /** The item it came beside, or on. */
  by: number;
  /** The kind of plant, when it is one. */
  plant: ItemKind | null;
  x: number;
  z: number;
  seed: number;
  /** How old the jar was when it came, in milliseconds. */
  born: number;
}

/** How likely each is in a landscape, against the others. What is left out never happens there. */
export interface Climate extends Partial<Record<FindName, number>> {
  /** What flowers there, when not the usual. */
  flowers?: readonly ItemKind[];
  /** What comes only after it has shown beforehand, so that there is always something that can. */
  ahead?: Partial<Record<FindName, number>>;
  /** Flowers come in winter too, as crocuses do through the snow. */
  inSnow?: true;
  /** How steep the ground may be for anything to come up on it, when it is not a gentle place. */
  steepest?: number;
}

/** Something happens about this often. The first time is within a day, so that one night away is enough. */
const EVERY = 0.8 * DAY_MS;
/** How long each stays. A shoot stays for good. */
const STAYS: Record<FindName, number> = {
  mushrooms: 5 * DAY_MS,
  shoot: Infinity,
  flower: 6 * DAY_MS,
  bloom: 4 * DAY_MS,
  leaves: 6 * DAY_MS,
  acorn: 9 * DAY_MS,
  snail: 9 * DAY_MS,
  shell: 12 * DAY_MS,
  cone: 9 * DAY_MS,
  feather: 5 * DAY_MS,
  clam: 7 * DAY_MS,
  chrysalis: 5 * DAY_MS,
  boat: Infinity,
  bed: Infinity,
};
/** A jar stays the player's own work, so there are never more than a few. */
const MOST = 6;
/** While some of them show beforehand, fewer come unannounced, or a jar that is visited every day would fill up. */
export const MOST_UNANNOUNCED = 3;
/** Of these there are never more than so many, or a small place would fill with them. */
const MOST_ALIKE: Partial<Record<FindName, number>> = { shoot: 3, flower: 3, shell: 3, cone: 3, feather: 1, clam: 3, chrysalis: 1 };
/** All that comes up under water, or lies there. Anything else needs dry ground. */
const UNDER_WATER: ReadonlySet<FindName> = new Set(["shoot", "snail", "shell", "clam"]);
/** These live there, and nowhere else. */
const ONLY_UNDER_WATER: ReadonlySet<FindName> = new Set(["clam"]);
/** Only a plant that is grown this far flowers, sheds leaves or has young ones. */
const GROWN = 0.4;
/** How seldom a cactus flowers when it could. Then it is something special. */
const RARELY = 0.3;
/** Room around each, to the glass and to everything else. */
const ROOM = 0.06;
const STEEPEST = 0.5;

/** What does not happen in a season. In winter nothing flowers, and the leaves are down already. */
const NOT_IN: Record<SeasonName, readonly FindName[]> = {
  spring: ["acorn"],
  summer: [],
  autumn: ["flower", "bloom", "chrysalis"],
  winter: ["mushrooms", "flower", "bloom", "leaves", "snail", "chrysalis"],
};

/** The same for what shows beforehand, which is every day in a jar that is visited every day. */
const MOST_ALIKE_AHEAD: Partial<Record<FindName, number>> = { ...MOST_ALIKE, mushrooms: 2 };
/** After this long, something that came makes way for a bud when there is no other room. Longer than half the days of anything with a bud, so what has just opened is never it. */
const MAKES_WAY = 3.2 * DAY_MS;
/** Whether it goes again. Young plants stay. */
const passes = ({ what }: Find): boolean => STAYS[what] < Infinity;
/** These show beforehand: caps under the moss, a bud, a frond still rolled up, a shell with only a chink open, a chrysalis on its twig. */
const SHOWS_AHEAD: ReadonlySet<FindName> = new Set(["mushrooms", "shoot", "flower", "bloom", "clam", "chrysalis"]);
/** A flower that hardly shows among its leaves makes no bud to look for. */
const NO_BUD: ReadonlySet<ItemKind> = new Set(["clover"]);
/** Left alone for this long, what was about to happen has happened. */
export const OPENS_AFTER = DAY_MS / 6;
/** While somebody stays and watches, it takes this long. */
const OPENS_BY_ITSELF = DAY_MS / 3;
/** It opened at this part of the time away, but never so long ago that more than half of its days are over. */
const OPENED_AT = 0.6;
/** A chrysalis opened only so long before somebody came back, however long they were away, so that they meet its butterfly. */
const JUST_NOW = DAY_MS / 72;
/** For so long the butterfly stays on the twig. Then only the empty case is left. */
const DRIES = DAY_MS / 4;

/** Whether it is still about to come, and only its bud is there. */
export const isAhead = ({ what, born }: Find, age: number): boolean => born > age && SHOWS_AHEAD.has(what);

/** Whether its butterfly has flown. Never say so while somebody looks on. */
export const hasFlown = ({ born }: Find, age: number): boolean => age - born > DRIES;

/** Whether it is still there. */
export const stays = ({ what, born }: Find, age: number): boolean => age - born < STAYS[what];

const speciesOf = (item: Item) => SPECIES.get(item.kind);
const grown = (item: Item) => growthAt(looksAge(item)) > GROWN;
/** Trees that shed something to be seen. */
export const SHEDS: ReadonlySet<ItemKind> = new Set(["acacia", "apple", "baobab", "birch", "cherry", "mangrove", "maple", "olive", "willow"]);
/** Cacti with a top to flower on. */
const BLOOMS: ReadonlySet<ItemKind> = new Set(["cactus", "saguaro"]);
/** Trees that drop cones. */
const CONES: ReadonlySet<ItemKind> = new Set(["pine"]);
const FLOWERS: readonly ItemKind[] = ["meadow-daisy", "crocus", "clover"];

/** What each can come beside. */
const BESIDE: Record<FindName, (item: Item) => boolean> = {
  mushrooms: (item) => !isPlant(item.kind) || (speciesOf(item)!.group === "trees" && grown(item)),
  // Young moss or a young lily would not be seen, and a clipped bush has none.
  shoot: (item) => {
    const species = speciesOf(item);
    return !!species && species.clings !== true && species.floats === undefined && item.cut === null && item.lift >= 0 && grown(item);
  },
  flower: () => true,
  bloom: (item) => BLOOMS.has(item.kind) && item.tilt === null && grown(item),
  leaves: (item) => SHEDS.has(item.kind) && grown(item),
  acorn: () => true,
  snail: () => true,
  shell: () => true,
  cone: (item) => CONES.has(item.kind) && grown(item),
  feather: () => true,
  clam: () => true,
  chrysalis: () => true,
  boat: () => false,
  bed: () => false,
};

/** Whether the thing it came beside is still in the jar. */
export const belongs = ({ by }: Find, { items }: Pick<JarState, "items">): boolean => items.some(({ id }) => id === by);

/**
 * Lets the jar live up to its present age, and returns what has come since it
 * last did. With `lately`, what the player has built has more of a say. What
 * comes keeps to the `season`, and what was there before stays. What
 * came beside something that was taken out is only forgotten when a visit
 * `begins`, because until then an undo can bring it back.
 */
export function live(state: JarState, climate: Climate, water: number | undefined, lately?: Lately, begins = true, season: SeasonName = "summer", most = MOST): Find[] {
  const from = state.livedTo;
  if (state.age <= from) return [];
  state.livedTo = state.age;
  const before = state.finds.filter((find) => stays(find, state.age) && (!begins || belongs(find, state)));
  const came: Find[] = [];
  for (let turn = Math.max(Math.floor(from / EVERY) - 1, 0); turn * EVERY <= state.age; turn++) {
    const seed = deriveSeed(deriveSeed(state.seed, 0x11fe), turn);
    const random = createRandom(seed);
    const born = Math.round((turn + 0.35 + 0.5 * random()) * EVERY);
    if (born <= from || born > state.age) continue;
    const there = [...before, ...came].filter((find) => stays(find, state.age) && belongs(find, state));
    const find = there.filter((one) => !isTrace(one)).length < most ? happen(state, climate, water, there, random, born, season, lately) : undefined;
    // While somebody was away for long, much came and went that nobody saw.
    if (find && stays(find, state.age)) came.push(find);
  }
  if (came.length > 0 || before.length < state.finds.length) state.finds = [...before, ...came];
  return came;
}

/**
 * Opens what was about to happen when the player left, and returns it. Whoever
 * was away for a while finds it open, after one day as after a hundred, and it
 * still has half of its days before it. Goes before `live`, which moves on to the present.
 */
export function openBuds(state: JarState): Find[] {
  const { age, livedTo: from } = state;
  const passed = age - from;
  const opened: Find[] = [];
  if (passed <= 0 || !state.finds.some((find) => isAhead(find, from))) return opened;
  const finds = state.finds.map((find) => {
    if (!isAhead(find, from) || (isAhead(find, age) && passed < OPENS_AFTER)) return find;
    const born = find.what === "chrysalis" ? Math.max(age - Math.min(JUST_NOW, passed / 2), Math.min(find.born, from + 1)) : passed < OPENS_AFTER ? find.born : Math.max(Math.min(find.born, from + passed * OPENED_AT), age - STAYS[find.what] / 2);
    const open = { ...find, born: Math.round(born) };
    opened.push(open);
    return open;
  });
  if (opened.length > 0) state.finds = finds;
  return opened;
}

/**
 * Chooses what happens next, and lets it be seen: its bud stands there from now
 * on. Everything about it is settled and saved here, so nothing that changes
 * later can break the promise. There is one at a time. One that is `hidden`,
 * because something was put on it, makes way for another.
 */
export function promise(state: JarState, climate: Climate, water: number | undefined, season: SeasonName, lately?: Lately, hidden: (find: Find) => boolean = () => false): Find | undefined {
  const { age, view } = state;
  // What stood beside something that was taken out may still come back with an undo, so it is only passed over.
  let kept = state.finds.filter((find) => stays(find, age) && !(isAhead(find, age) && hidden(find)));
  if (kept.some((find) => isAhead(find, age) && belongs(find, state))) return undefined;
  const random = createRandom(deriveSeed(deriveSeed(state.seed, 0x500), Math.floor(age / 1000)));
  for (;;) {
    const here = kept.filter((find) => belongs(find, state));
    let best: { find: Find; near: number } | undefined;
    // Of many places for the same thing, it takes the one where somebody is most likely to see it. In a full jar it takes as many to find room for one.
    for (let i = 0; i < 40 && !(best && i >= TRIES) && here.filter(passes).length < MOST; i++) {
      const find = happen(state, climate, water, here, random, Math.round(age + OPENS_BY_ITSELF), season, lately, i < 6 ? "ahead" : "anywhere");
      if (!find || (best && find.what !== best.find.what)) continue;
      const near = inView(state, find, view.azimuth);
      if (!best || near > best.near) best = { find, near };
    }
    if (best) {
      state.finds = [...kept, best.find];
      return best.find;
    }
    // Where somebody comes every day, the oldest goes a little sooner, so that there is always something to wait for.
    const oldest = here.filter((find) => passes(find) && age - find.born > MAKES_WAY).sort((one, other) => one.born - other.born)[0];
    if (!oldest) return undefined;
    kept = kept.filter((find) => find !== oldest);
  }
}

const TRIES = 10;
/** What stands before something hides it as far as this many times its own reach, because the player looks down on it. */
const HIDES = 2.4;

/**
 * How likely somebody is to notice what stands there, who looks from this side:
 * far in front, near what they planted last, and with nothing before it.
 */
export function inView({ items, soil }: JarState, { x, z }: Find, azimuth: number): number {
  const [towardsX, towardsZ] = [Math.sin(azimuth), Math.cos(azimuth)];
  const last = items.reduce<Item | undefined>((latest, item) => (latest && latest.id > item.id ? latest : item), undefined);
  let worth = (x * towardsX + z * towardsZ) / soil.vessel.innerRadius;
  if (last) worth -= Math.min(Math.hypot(last.x - x, last.z - z), 1) * 0.5;
  for (const item of items) {
    const [dx, dz] = [item.x - x, item.z - z];
    const before = dx * towardsX + dz * towardsZ;
    const reach = reachOf(item);
    if (speciesOf(item)?.group === "ground cover" || before <= 0 || before > reach * HIDES + 0.1) continue;
    worth -= Math.max(1 - Math.abs(dx * towardsZ - dz * towardsX) / (reach + 0.04), 0) * 1.5;
  }
  return worth;
}

function happen(state: JarState, climate: Climate, water: number | undefined, there: readonly Find[], random: Random, born: number, season: SeasonName, lately?: Lately, buds?: "ahead" | "anywhere"): Find | undefined {
  const ahead = buds !== undefined;
  if (ahead) climate = { ...climate, ...climate.ahead };
  const alike = ahead ? MOST_ALIKE_AHEAD : MOST_ALIKE;
  // Where the old wood has its mushrooms already, they come up in the open too.
  const anywhere = (what: FindName) => ahead && what === "mushrooms" && (buds === "anywhere" || !wood?.length);
  const flowers = (climate.flowers ?? FLOWERS).filter((kind) => !ahead || !NO_BUD.has(kind));
  const dry = state.items.filter(({ x, z }) => !isWet(state, water, x, z));
  const wet = state.items.filter((item) => !dry.includes(item));
  // Mushrooms come up beside old wood, and not beside a stone. A snail likes it damp.
  const wood = lately && oldWood(state.items);
  if (lately) climate = { ...climate, ...(climate.mushrooms && { mushrooms: climate.mushrooms * 1.5 }), ...(climate.snail && { snail: climate.snail * (lately.misted ? 3 : 0.5) }) };
  const choices = FINDS.filter((name) => climate[name] && (!ahead || SHOWS_AHEAD.has(name)) && (!NOT_IN[season].includes(name) || (name === "flower" && climate.inSnow)) && there.filter(({ what }) => what === name).length < (alike[name] ?? MOST))
    .map((what) => ({
      what,
      // The same thing twice at once is less of a surprise.
      weight: (climate[what]! * (ahead && what === "bloom" ? RARELY : 1)) / (1 + 2 * there.filter((find) => find.what === what).length),
      beside: (what === "mushrooms" && wood && !anywhere(what) ? wood : ONLY_UNDER_WATER.has(what) ? wet : UNDER_WATER.has(what) ? state.items : dry).filter((item) => (BESIDE[what](item) || anywhere(what)) && !(what === "leaves" && season === "autumn" && BLOSSOMS.has(item.kind)) && !there.some((find) => find.what === what && find.by === item.id)),
    }))
    .filter(({ beside }) => beside.length > 0);
  // Where there is no room for one thing, another may still fit.
  while (choices.length > 0) {
    let left = random() * choices.reduce((sum, { weight }) => sum + weight, 0);
    const at = Math.max(choices.findIndex(({ weight }) => (left -= weight) < 0), 0);
    const { what, beside } = choices.splice(at, 1)[0]!;
    if (what === "bloom" && !ahead && random() >= RARELY) continue;
    const item = beside[Math.floor(random() * beside.length)]!;
    const seed = Math.floor(random() * 2 ** 32);
    const place = what === "bloom" ? item : spot(state, item, water, there, random, what === "leaves" ? 0.02 : 0.05, UNDER_WATER.has(what), climate.steepest ?? STEEPEST);
    if (!place) continue;
    const plant = what === "shoot" ? item.kind : what === "mushrooms" ? (random() < 0.7 ? "brown-mushroom" : "toadstool") : what === "flower" ? flowers[Math.floor(random() * flowers.length)]! : null;
    const whole = (value: number) => Math.round(value * 1000) / 1000;
    return { what, by: item.id, plant, x: whole(place.x), z: whole(place.z), seed, born };
  }
  return undefined;
}

const isWet = ({ soil }: JarState, water: number | undefined, x: number, z: number): boolean => water !== undefined && soilHeight(soil, x, z) < water + 0.01;

/** How far it covers the ground. Moss and vines spread much further than their foot. */
export const covers = (item: Item) => reachOf(item) * (speciesOf(item)?.clings === true ? 2.1 : 1);

/** A free spot at the foot of something, on the side where the player last looked from if there is one. */
function spot(state: JarState, item: Item, water: number | undefined, there: readonly Find[], random: Random, gap: number, mayBeWet: boolean, steepest: number): { x: number; z: number } | undefined {
  const { soil, items, view } = state;
  const { vessel } = soil;
  const [towardsX, towardsZ] = [Math.sin(view.azimuth), Math.cos(view.azimuth)];
  // What grows under water has its young there too, and nothing else comes there.
  const under = isWet(state, water, item.x, item.z);
  if (under && !mayBeWet) return undefined;
  let best: { x: number; z: number; score: number } | undefined;
  for (let i = 0; i < 48; i++) {
    const angle = random() * Math.PI * 2;
    const away = covers(item) + gap + random() * 0.14;
    const [x, z] = [item.x + Math.sin(angle) * away, item.z + Math.cos(angle) * away];
    if (fromCore(vessel, x, z) > vessel.innerRadius - ROOM * 1.5 || isWet(state, water, x, z) !== under) continue;
    if (items.some((other) => other !== item && Math.hypot(other.x - x, other.z - z) < covers(other) + ROOM * 0.6)) continue;
    if (there.some((find) => find.what !== "bloom" && Math.hypot(find.x - x, find.z - z) < 0.16)) continue;
    const slope = Math.hypot(soilHeight(soil, x + 0.04, z) - soilHeight(soil, x - 0.04, z), soilHeight(soil, x, z + 0.04) - soilHeight(soil, x, z - 0.04)) / 0.08;
    if (slope > steepest) continue;
    const score = Math.sin(angle) * towardsX + Math.cos(angle) * towardsZ + (x * towardsX + z * towardsZ) * 0.5 + random() * 0.4;
    if (!best || score > best.score) best = { x, z, score };
  }
  return best;
}
