import { footprintOf } from "./footprints";
import { lookedAge, opensAt } from "./grown";
import { groundHeight, type Ground } from "./ground";
import { DAY_MS, elderAt, growthAt, looksAge } from "./growth";
import { isPlant, reachOf, type Item, type ItemKind } from "./items";
import { countLateCushions } from "./plants/moss";
import { createRandom, deriveSeed } from "./random";
import { itemShape } from "./shapes";
import { fitPlant } from "./shapes/fit";
import { countFronds } from "./shapes/frond";
import { countSeedlings } from "./shapes/seedlings";
import { SPECIES } from "./species";
import type { SeasonName } from "./season";

/** One thing that happened while nobody looked, and that can be seen. */
export interface Tiding {
  id: number;
  did: "flowered" | "reached" | "met" | "outgrew" | "unrolled" | "seeded" | "cushioned" | "taller" | "wider";
  /** The other thing it has to do with. */
  other?: number;
  /** How many fronds or cushions are new, or by how many millimetres it grew. */
  many?: number;
  /** How long ago it was, in milliseconds. Growing has no moment. */
  ago?: number;
}

/** What somebody would tell first. What has to do with where the player put things comes before what a plant does anywhere. */
const WORTH: Record<Tiding["did"], number> = { flowered: 6, reached: 6, met: 5, outgrew: 4.5, seeded: 4, unrolled: 3.5, cushioned: 3, taller: 1.5, wider: 1 };
/** Chance adds up to this much, so that it is not the same every day. */
const CHANCE = 1.2;
/** What the last visit told is only told again when there is nothing else. */
const TOLD = 5;
/** Beyond the days that have a name of their own, a moment is less worth telling. */
const LONG_AGO = { from: 6 * DAY_MS, less: 2.5 } as const;
/** One unit is ten centimetres. */
const MILLIMETRES = 100;
/** Growing by less than this, in millimetres, is not worth a word. */
const LEAST = 2;
const FERNS: ReadonlySet<ItemKind> = new Set(["fern", "bronze-fern"]);
const SEEDS: ReadonlySet<ItemKind> = new Set(["cornflower", "crocus", "edelweiss", "meadow-daisy", "poppy", "thrift"]);
/** Patches overlap this much before they look like one. */
const MEETS = 0.03;
/** A plant is seen to be taller than its neighbour from here on. */
const TALLER = 1.05;
const NEAR = 0.65;
/** So exactly is it known when something happened. */
const EXACT = DAY_MS / 24;

/** The moment, as time ago, from which something is so. It has to be so now and not at first. */
function* since(ms: number, isSo: (ago: number) => boolean): Generator<void, number> {
  let [not, so] = [ms, 0];
  while (not - so > EXACT) {
    const middle = (not + so) / 2;
    if (isSo(middle)) so = middle;
    else not = middle;
    yield;
  }
  return so;
}

const highest = (positions: ArrayLike<number>): number => {
  let top = 0;
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]!);
  return top;
};

const shapeAt = (item: Item, ago: number) => itemShape(item.kind, item.seed, lookedAge(item, ago));

const tallAt = (item: Item, ago: number): number => highest(shapeAt(item, ago).positions) * item.scale;

/** How far a plant reaches from its foot in one direction, or furthest in any. */
function farAt(item: Item, ago: number, ground: Ground, towards?: [x: number, z: number]): number {
  const { positions } = fitPlant(shapeAt(item, ago), item, ground);
  let far = 0;
  for (let i = 0; i < positions.length; i += 3) {
    const [x, z] = [positions[i]!, positions[i + 2]!];
    far = Math.max(far, towards ? x * towards[0] + z * towards[1] : Math.hypot(x, z));
  }
  return far;
}

/** Whether a place is on something stiff, seen from above. */
function isOn(thing: Item, x: number, z: number): boolean {
  const outline = footprintOf(thing.model)?.outline;
  const [cos, sin] = [Math.cos(thing.turn), Math.sin(thing.turn)];
  const [dx, dz] = [(x - thing.x) / thing.scale, (z - thing.z) / thing.scale];
  if (!outline) return Math.hypot(dx, dz) * thing.scale < reachOf(thing) * 0.6;
  const [a, b] = [dx * cos - dz * sin, dz * cos + dx * sin];
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [[ax, az], [bx, bz]] = [outline[i]!, outline[j]!];
    if (az > b !== bz > b && a < ((bx - ax) * (b - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Whether a vine lies on something by then, and not only with the edge of a leaf. */
function liesOn(item: Item, thing: Item, ago: number, ground: Ground): boolean {
  const { positions } = fitPlant(shapeAt(item, ago), item, ground);
  let on = 0;
  for (let i = 0; i < positions.length; i += 3) if (isOn(thing, item.x + positions[i]!, item.z + positions[i + 2]!)) on++;
  return on > 40;
}

/** Everything about one plant that is worth telling, a little at a time. */
function* about(item: Item, items: readonly Item[], ms: number, ground: Ground, season: SeasonName): Generator<void, Tiding[]> {
  const { id, kind, seed } = item;
  const found: Tiding[] = [];
  const [before, now] = [lookedAge(item, ms), looksAge(item)];
  if (now === before) return found;
  const near = (other: Item) => Math.hypot(other.x - item.x, other.z - item.z);

  const opens = opensAt(kind);
  if (opens !== undefined && season !== "winter") {
    const isOpen = (ago: number) => growthAt(lookedAge(item, ago)) >= opens;
    if (isOpen(0) && !isOpen(ms)) found.push({ id, did: "flowered", ago: yield* since(ms, isOpen) });
  }
  const counted = function* (did: "unrolled" | "seeded" | "cushioned", count: (age: number) => number): Generator<void> {
    const last = count(now);
    const many = last - count(before);
    // The latest is the one to look for.
    if (many > 0) found.push({ id, did, many, ago: yield* since(ms, (ago) => count(lookedAge(item, ago)) >= last) });
  };
  if (FERNS.has(kind)) yield* counted("unrolled", (age) => countFronds(seed, growthAt(age), elderAt(age)));
  if (SEEDS.has(kind)) yield* counted("seeded", (age) => countSeedlings(elderAt(age)));
  if (kind === "moss") yield* counted("cushioned", (age) => countLateCushions(elderAt(age)));

  if (kind === "vine") {
    for (const thing of items) {
      if (isPlant(thing.kind) || thing.lift > 0.05 || near(thing) > 1.1 * item.scale + reachOf(thing)) continue;
      const reached = (ago: number) => liesOn(item, thing, ago, ground);
      yield;
      if (reached(0) && !reached(ms)) found.push({ id, did: "reached", other: thing.id, ago: yield* since(ms, reached) });
    }
  }
  if (kind === "moss") {
    for (const other of items) {
      const gap = near(other);
      if (other.kind !== "moss" || other.id <= id || gap > 1 || gap === 0) continue;
      const towards: [number, number] = [(other.x - item.x) / gap, (other.z - item.z) / gap];
      const touch = (ago: number) => farAt(item, ago, ground, towards) + farAt(other, ago, ground, [-towards[0], -towards[1]]) - MEETS > gap;
      yield;
      if (touch(0) && !touch(ms)) found.push({ id, did: "met", other: other.id, ago: yield* since(ms, touch) });
    }
  }
  yield;
  const low = SPECIES.get(kind)!.group === "ground cover" || kind === "vine";
  if (low) {
    const many = Math.round((farAt(item, 0, ground) - farAt(item, ms, ground)) * MILLIMETRES);
    if (many >= LEAST) found.push({ id, did: "wider", many });
    return found;
  }
  const [was, is] = [tallAt(item, ms), tallAt(item, 0)];
  const many = Math.round((is - was) * MILLIMETRES);
  if (many >= LEAST) found.push({ id, did: "taller", many });
  if (item.tilt || item.cut) return found;
  const foot = groundHeight({ soil: ground.soil }, item.x, item.z) + item.lift;
  for (const other of items) {
    if (isPlant(other.kind) || other.kind === "wood" || other.tilt || near(other) > NEAR + reachOf(other) * 0.5) continue;
    const high = footprintOf(other.model)?.height ?? highest(itemShape(other.kind, other.seed, 0, other.model).positions);
    const top = (groundHeight({ soil: ground.soil }, other.x, other.z) + other.lift + high * other.scale - foot) * TALLER;
    // Next to a pebble, or a log that lies there, that says nothing.
    if (high * other.scale < 0.15 || is <= top || was > top) continue;
    found.push({ id, did: "outgrew", other: other.id, ago: yield* since(ms, (ago) => tallAt(item, ago) > top) });
  }
  return found;
}

/**
 * What happened in the last `ms` that is most worth telling, the best first.
 * All of it follows from what the plants look like then and now, so it is true.
 * `turn` is chance's seed, and `told` says what was spoken of the last time.
 * Rests often, because growing a plant again takes a few milliseconds.
 */
export function* tidings(items: readonly Item[], ground: Ground, ms: number, turn: number, season: SeasonName, told: (tiding: Tiding, kind: ItemKind) => boolean = () => false): Generator<void, { tiding: Tiding; worth: number }[]> {
  const all: { tiding: Tiding; worth: number }[] = [];
  const seen = new Map<ItemKind, number>();
  const plants = items
    .filter(({ kind }) => isPlant(kind))
    .map((item) => ({ item, by: createRandom(deriveSeed(item.seed, turn))() }))
    .sort((a, b) => a.by - b.by);
  for (const { item, by } of plants) {
    // A lawn says no more than a few patches of it.
    const many = (seen.get(item.kind) ?? 0) + 1;
    seen.set(item.kind, many);
    if (many > 6) continue;
    for (const tiding of yield* about(item, items, ms, ground, season)) {
      all.push({ tiding, worth: WORTH[tiding.did] + by * CHANCE - (told(tiding, item.kind) ? TOLD : 0) - ((tiding.ago ?? 0) > LONG_AGO.from ? LONG_AGO.less : 0) });
    }
    yield;
  }
  return all.sort((a, b) => b.worth - a.worth);
}
