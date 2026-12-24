import { growthAt, looksAge } from "./growth";
import { isPlant, type Item, type ItemKind } from "./items";
import { createRandom, deriveSeed } from "./random";
import { itemShape } from "./shapes";
import { countFronds } from "./shapes/frond";
import { SPECIES } from "./species";

/** Something a plant did that can be seen when looking back at how it was. */
export interface Change {
  id: number;
  did: "flowered" | "unrolled" | "taller" | "fuller";
  /** How many fronds a fern unrolled. */
  fronds?: number;
}

/** How grown a plant is when its flowers are open for all to see. */
const IN_FLOWER = 0.78;
const EARLY: ReadonlyMap<ItemKind, number> = new Map([["rose", 0.6], ["crocus", 0.6]]);
const FLOWERS_IN_WATER: ReadonlySet<ItemKind> = new Set(["lotus", "water-lily"]);
const FERNS: ReadonlySet<ItemKind> = new Set(["fern", "bronze-fern"]);
/** Growing by less than this part of its size is easily missed. */
const PLAIN = 1.15;
/** So many plants are looked at closely, since that means growing each of them twice. */
const MOST = 4;

const opensAt = (kind: ItemKind): number | undefined =>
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
const lookedAge = (item: Item, ms: number): number => looksAge({ ...item, age: Math.max(item.age - ms, 0) });

/** Whether its flowers opened in this time. */
function flowered(item: Item, ms: number): boolean {
  const opens = opensAt(item.kind);
  return opens !== undefined && growthAt(lookedAge(item, ms)) < opens && growthAt(looksAge(item)) >= opens;
}

/** The plainest thing one plant did in this time, if there is any. */
function changeIn(item: Item, ms: number): Change | undefined {
  const { id, kind, seed } = item;
  if (flowered(item, ms)) return { id, did: "flowered" };
  const [before, now] = [lookedAge(item, ms), looksAge(item)];
  if (FERNS.has(kind)) {
    const fronds = countFronds(seed, growthAt(now)) - countFronds(seed, growthAt(before));
    if (fronds > 0) return { id, did: "unrolled", fronds };
  }
  if (now === before) return undefined;
  const [was, is] = [sizeOf(item, before), sizeOf(item, now)];
  const [up, out] = [is.tall / was.tall, is.wide / was.wide];
  if (Math.max(up, out) < PLAIN) return undefined;
  // Nobody thinks of moss as tall.
  return { id, did: up > out && SPECIES.get(kind)!.group !== "ground cover" ? "taller" : "fuller" };
}

/**
 * What the player's own plants did in the last `ms`, one of them. A flower that
 * opened comes first. Otherwise `turn` picks, so that it is not always the same plant.
 * Rests after each plant, because growing one takes a few milliseconds.
 */
export function* whatGrew(items: readonly Item[], ms: number, turn: number): Generator<void, Change | undefined> {
  if (ms <= 0) return undefined;
  const plants = items
    .filter(({ kind }) => isPlant(kind))
    .map((item) => ({ item, first: flowered(item, ms) ? 0 : 1, by: createRandom(deriveSeed(item.seed, turn))() }))
    .sort((a, b) => a.first - b.first || a.by - b.by);
  // Of each kind one is enough, so that a lawn does not hide the tree.
  const kinds = new Set<ItemKind>();
  const looked = plants.filter(({ item: { kind } }) => !kinds.has(kind) && kinds.add(kind)).slice(0, MOST);
  for (const { item } of looked) {
    const change = changeIn(item, ms);
    if (change) return change;
    yield;
  }
  return undefined;
}
