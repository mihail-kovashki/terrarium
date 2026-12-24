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
export const FINDS = ["mushrooms", "shoot", "flower", "bloom", "leaves", "acorn", "snail", "shell", "cone", "feather"] as const;
export type FindName = (typeof FINDS)[number];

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
};
/** A jar stays the player's own work, so there are never more than a few. */
const MOST = 6;
/** Of these there are never more than so many, or a small place would fill with them. */
const MOST_ALIKE: Partial<Record<FindName, number>> = { shoot: 3, flower: 3, shell: 3, cone: 3, feather: 1 };
/** All that comes up under water, or lies there. Anything else needs dry ground. */
const UNDER_WATER: ReadonlySet<FindName> = new Set(["shoot", "snail", "shell"]);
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
  autumn: ["flower", "bloom"],
  winter: ["mushrooms", "flower", "bloom", "leaves", "snail"],
};

/** Whether it is still there. */
export const stays = ({ what, born }: Find, age: number): boolean => age - born < STAYS[what];

const speciesOf = (item: Item) => SPECIES.get(item.kind);
const grown = (item: Item) => growthAt(looksAge(item)) > GROWN;
/** Trees that shed something to be seen. */
const SHEDS: ReadonlySet<ItemKind> = new Set(["acacia", "apple", "baobab", "birch", "cherry", "mangrove", "maple", "olive", "willow"]);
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
export function live(state: JarState, climate: Climate, water: number | undefined, lately?: Lately, begins = true, season: SeasonName = "summer"): Find[] {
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
    const find = there.length < MOST ? happen(state, climate, water, there, random, born, season, lately) : undefined;
    // While somebody was away for long, much came and went that nobody saw.
    if (find && stays(find, state.age)) came.push(find);
  }
  if (came.length > 0 || before.length < state.finds.length) state.finds = [...before, ...came];
  return came;
}

function happen(state: JarState, climate: Climate, water: number | undefined, there: readonly Find[], random: Random, born: number, season: SeasonName, lately?: Lately): Find | undefined {
  const flowers = climate.flowers ?? FLOWERS;
  const dry = state.items.filter(({ x, z }) => !isWet(state, water, x, z));
  // Mushrooms come up beside old wood, and not beside a stone. A snail likes it damp.
  const wood = lately && oldWood(state.items);
  if (lately) climate = { ...climate, ...(climate.mushrooms && { mushrooms: climate.mushrooms * 1.5 }), ...(climate.snail && { snail: climate.snail * (lately.misted ? 3 : 0.5) }) };
  const choices = FINDS.filter((name) => climate[name] && (!NOT_IN[season].includes(name) || (name === "flower" && climate.inSnow)) && there.filter(({ what }) => what === name).length < (MOST_ALIKE[name] ?? MOST))
    .map((what) => ({
      what,
      // The same thing twice at once is less of a surprise.
      weight: climate[what]! / (1 + 2 * there.filter((find) => find.what === what).length),
      beside: (what === "mushrooms" && wood ? wood : UNDER_WATER.has(what) ? state.items : dry).filter((item) => BESIDE[what](item) && !(what === "leaves" && season === "autumn" && BLOSSOMS.has(item.kind)) && !there.some((find) => find.what === what && find.by === item.id)),
    }))
    .filter(({ beside }) => beside.length > 0);
  // Where there is no room for one thing, another may still fit.
  while (choices.length > 0) {
    let left = random() * choices.reduce((sum, { weight }) => sum + weight, 0);
    const at = Math.max(choices.findIndex(({ weight }) => (left -= weight) < 0), 0);
    const { what, beside } = choices.splice(at, 1)[0]!;
    if (what === "bloom" && random() >= RARELY) continue;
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
const covers = (item: Item) => reachOf(item) * (speciesOf(item)?.clings === true ? 2.1 : 1);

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
