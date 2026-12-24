import { DAY_MS, elderAt, growthAt, looksAge } from "./growth";
import { isPlant, type Item, type ItemKind } from "./items";
import { countLateCushions } from "./plants/moss";
import { createRandom, deriveSeed } from "./random";
import { itemShape } from "./shapes";
import { countFronds } from "./shapes/frond";
import { countSeedlings } from "./shapes/seedlings";
import { SPECIES } from "./species";

/** Something a plant did that can be seen when looking back at how it was. */
export interface Change {
  id: number;
  did: "flowered" | "unrolled" | "seeded" | "cushioned" | "taller" | "fuller";
  /** How many fronds or cushions are new. */
  many?: number;
}

export interface Grown {
  /** What one of them did. */
  change?: Change | undefined;
  /** Whether hardly any plant looks as it did. */
  everything: boolean;
}

/** How grown a plant is when its flowers are open for all to see. */
const IN_FLOWER = 0.78;
const EARLY: ReadonlyMap<ItemKind, number> = new Map([["rose", 0.6], ["crocus", 0.6]]);
const FLOWERS_IN_WATER: ReadonlySet<ItemKind> = new Set(["lotus", "water-lily"]);
const FERNS: ReadonlySet<ItemKind> = new Set(["fern", "bronze-fern"]);
/** Those that seed themselves as they grow old. */
const SEEDS: ReadonlySet<ItemKind> = new Set(["cornflower", "crocus", "edelweiss", "meadow-daisy", "poppy", "thrift"]);
/** After this long, a plant that has grown by this much is another one than before. */
const LONG = 5 * DAY_MS;
const MUCH = 0.15;
/** Growing by less than this part of its size is easily missed. */
const PLAIN = 1.15;
/** So many plants are looked at closely, since that means growing each of them twice. */
const MOST = 4;

/** How grown a plant is when it flowers, or nothing for one that is grown for its leaves. */
export const opensAt = (kind: ItemKind): number | undefined =>
  SPECIES.get(kind)!.group === "flowers" || FLOWERS_IN_WATER.has(kind) ? (EARLY.get(kind) ?? IN_FLOWER) : undefined;

/** How tall a plant is, and how far it reaches from its foot. */
function sizeOf({ kind, seed }: Item, age: number): { tall: number; wide: number } {
  const { positions } = itemShape(kind, seed, age);
  let [tall, wide] = [0, 0];
  for (let i = 0; i < positions.length; i += 3) {
    tall = Math.max(tall, positions[i + 1]!);
    wide = Math.max(wide, Math.hypot(positions[i]!, positions[i + 2]!));
  }
  return { tall, wide };
}

/** How old a plant looked this long ago. */
export const lookedAge = (item: Item, ms: number): number => looksAge({ ...item, age: Math.max(item.age - ms, 0) });

/** Whether its flowers opened in this time. */
function flowered(item: Item, ms: number): boolean {
  const opens = opensAt(item.kind);
  return opens !== undefined && growthAt(lookedAge(item, ms)) < opens && growthAt(looksAge(item)) >= opens;
}

/** What one plant did in this time, the plainest first. */
function* changesIn(item: Item, ms: number): Generator<Change> {
  const { id, kind, seed } = item;
  if (flowered(item, ms)) yield { id, did: "flowered" };
  const [before, now] = [lookedAge(item, ms), looksAge(item)];
  if (now === before) return;
  const more = (count: (age: number) => number) => count(now) - count(before);
  if (FERNS.has(kind)) {
    const many = more((age) => countFronds(seed, growthAt(age), elderAt(age)));
    if (many > 0) yield { id, did: "unrolled", many };
  }
  if (SEEDS.has(kind) && more((age) => countSeedlings(elderAt(age))) > 0) yield { id, did: "seeded" };
  if (kind === "moss") {
    const many = more((age) => countLateCushions(elderAt(age)));
    if (many > 0) yield { id, did: "cushioned", many };
  }
  const [was, is] = [sizeOf(item, before), sizeOf(item, now)];
  const [up, out] = [is.tall / was.tall, is.wide / was.wide];
  // Nobody thinks of moss as tall.
  if (Math.max(up, out) >= PLAIN) yield { id, did: up > out && SPECIES.get(kind)!.group !== "ground cover" ? "taller" : "fuller" };
}

/**
 * What the player's own plants did in the last `ms`, and one of them above all.
 * A flower that opened comes first. Otherwise `turn` picks, so that it is not
 * always the same plant, and `told` says what has just been spoken of.
 * Rests after each plant, because growing one takes a few milliseconds.
 */
export function* whatGrew(items: readonly Item[], ms: number, turn: number, told: (change: Change, kind: ItemKind) => boolean = () => false): Generator<void, Grown> {
  if (ms <= 0) return { everything: false };
  const all = items.filter(({ kind }) => isPlant(kind));
  const much = all.filter((item) => growthAt(looksAge(item)) - growthAt(lookedAge(item, ms)) >= MUCH);
  const everything = ms >= LONG && all.length >= 3 && much.length >= all.length * 0.75;
  const plants = all
    .map((item) => ({ item, first: flowered(item, ms) ? 0 : 1, by: createRandom(deriveSeed(item.seed, turn))() }))
    .sort((a, b) => a.first - b.first || a.by - b.by);
  // Of each kind one is enough, so that a lawn does not hide the tree.
  const kinds = new Set<ItemKind>();
  const looked = plants.filter(({ item: { kind } }) => !kinds.has(kind) && kinds.add(kind)).slice(0, MOST);
  for (const { item } of looked) {
    for (const change of changesIn(item, ms)) if (!told(change, item.kind)) return { change, everything };
    yield;
  }
  return { everything };
}
