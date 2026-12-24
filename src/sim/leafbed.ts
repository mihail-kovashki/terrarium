import { covers, SHEDS, type Find } from "./finds";
import { NEXT_AFTER } from "./craft";
import { growthAt, looksAge } from "./growth";
import { isPlant, reachOf, type Item, type ItemKind } from "./items";
import { createRandom, deriveSeed } from "./random";
import { soilHeight } from "./soil";
import { SPECIES } from "./species";
import type { JarState } from "./state";
import { fromCore } from "./vessel";

/** Leaves that fell, a heap of them, a trail on the way home, a bed, and somebody asleep in it. */
export const LEAF_STEPS = 5;
/** From this step on there is a bed. */
export const BED = 4;
/** So many different things may lie beside the bed once it is lived in. */
export const KEEPSAKES = 4;
/** Room for the fallen leaves. */
export const ROOM = 0.17;
/** The whole bed, with the leaves on its outside. */
const ALL = 0.27;
/** From the middle of the bed to its rim, for a hedgehog of the usual size. */
export const RIM = 0.195;
const STEEPEST = 0.5;

const HEDGEHOG = /^ornament-hedgehog-/;
const ASLEEP = "ornament-hedgehog-asleep";

/** Whose story it is: one that sleeps, if there is one. */
export const gatherer = ({ items }: Pick<JarState, "items">): Item | undefined => {
  const all = items.filter(({ model }) => HEDGEHOG.test(model ?? ""));
  return all.find(({ model }) => model === ASLEEP) ?? all[0];
};

/** How large its leaves and its bed are. They fit whoever sleeps there. */
export const bedSize = ({ scale }: Pick<Item, "scale">): number => Math.min(Math.max(scale, 0.7), 1.8);

const isLeaves = ({ what }: Find): boolean => what === "bed";

/** What there is of the story so far, the first step first. The first two lie where the leaves fell, and the others at the bed. */
export const gathered = (state: Pick<JarState, "finds" | "items">): Find[] =>
  state.finds.filter((find) => isLeaves(find) && state.items.some(({ id }) => id === find.by)).sort((one, other) => one.born - other.born);

/** Which thing lies beside the bed now. */
export const keepsakeOf = ({ seed }: Pick<Find, "seed">): number => seed % KEEPSAKES;

/** Whether a leaf can lie here: on dry ground, and not under something. The one who gathers them is no hindrance. */
export const isOpen = ({ soil, items }: Pick<JarState, "soil" | "items">, water: number | undefined, x: number, z: number, but?: number): boolean =>
  fromCore(soil.vessel, x, z) < soil.vessel.innerRadius - 0.05 &&
  (water === undefined || soilHeight(soil, x, z) > water + 0.01) &&
  items.every((item) => item.id === but || Math.hypot(item.x - x, item.z - z) > (isPlant(item.kind) ? 0.35 : 0.85) * reachOf(item));

/**
 * Goes one step on when somebody comes back after `away`, and returns whether
 * anything changed. Unlike the boat this one never ends: once the bed is lived
 * in, another small thing lies beside it on every return. One that is asleep
 * lies in its bed, and one that is up has it close by. When the hedgehog was put
 * elsewhere, its bed is there too the next time.
 */
export function gatherOn(state: JarState, water: number | undefined, away: number): boolean {
  if (away < NEXT_AFTER) return false;
  const others = state.finds.filter((find) => !isLeaves(find));
  const hedgehog = gatherer(state);
  if (!hedgehog || Math.abs(hedgehog.lift) > 0.2) {
    if (others.length === state.finds.length) return false;
    state.finds = others;
    return true;
  }
  const by = hedgehog.id;
  let done = gathered(state).filter((find) => find.by === by);
  const seed = deriveSeed(hedgehog.seed, 0x1eaf);
  const now = { what: "bed", by, born: state.age } as const;
  if (done.length === 0) {
    const under = findLeaves(state, hedgehog, water, others, deriveSeed(seed, Math.floor(state.age / 1000)));
    if (!under) return false;
    done = [{ ...now, ...under, seed }];
  } else {
    const [first] = done as [Find, ...Find[]];
    const last = done.at(-1)!;
    const home = done[2];
    const bed = done.length < 2 ? undefined : bedPlace(state, hedgehog, water, [...others, first], home);
    if (done.length >= 2 && !bed) return false;
    const { x, z } = bed ?? first;
    // The bed comes along with whoever sleeps in it.
    done = done.map((find, i) => (i < 2 || (find.x === x && find.z === z) ? find : { ...find, x, z }));
    if (done.length === LEAF_STEPS) done.pop();
    const { plant } = first;
    // Never the same thing twice in a row.
    const next = keepsakeOf(last) + 1 + (deriveSeed(seed, Math.floor(state.age / 1000)) % (KEEPSAKES - 1));
    done.push({ ...now, plant, x, z, seed: seed - (seed % KEEPSAKES) + (next % KEEPSAKES) });
  }
  state.finds = [...others, ...done];
  return true;
}

const whole = (value: number) => Math.round(value * 1000) / 1000;

/** Where its bed is: around it when it sleeps, and otherwise on an open place close by, where the bed stays while the hedgehog does. */
function bedPlace(state: JarState, hedgehog: Item, water: number | undefined, others: readonly Find[], now: Find | undefined): { x: number; z: number } | undefined {
  if (hedgehog.model === ASLEEP) return { x: hedgehog.x, z: hedgehog.z };
  const { soil, view } = state;
  const all = ALL * bedSize(hedgehog);
  const near = reachOf(hedgehog) * 0.75 + all;
  const worth = (x: number, z: number): number => {
    if (others.some((find) => Math.hypot(find.x - x, find.z - z) < all + 0.12)) return -Infinity;
    const spots = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [0.5, 1].map((far) => [x + Math.cos(i * 0.785) * all * far, z + Math.sin(i * 0.785) * all * far] as const));
    // Its rim may touch something that stands there, but not its middle.
    const shut = spots.filter(([sx, sz]) => !isOpen(state, water, sx, sz)).length;
    if (!isOpen(state, water, x, z) || shut > 3) return -Infinity;
    const heights = spots.map(([sx, sz]) => soilHeight(soil, sx, sz));
    const slope = (Math.max(...heights) - Math.min(...heights)) / (2 * all);
    return slope > STEEPEST ? -Infinity : (x * Math.sin(view.azimuth) + z * Math.cos(view.azimuth)) * 0.4 - Math.hypot(x - hedgehog.x, z - hedgehog.z) - slope - shut * 0.3;
  };
  if (now && Math.hypot(now.x - hedgehog.x, now.z - hedgehog.z) < near * 2 && worth(now.x, now.z) > -Infinity) return { x: now.x, z: now.z };
  let best: { x: number; z: number; score: number } | undefined;
  for (let i = 0; i < 24 * 7; i++) {
    const [angle, far] = [(i % 24) * 0.2618, near * (1 + Math.floor(i / 24) * 0.2)];
    const [x, z] = [whole(hedgehog.x + Math.sin(angle) * far), whole(hedgehog.z + Math.cos(angle) * far)];
    const score = worth(x, z);
    if (score > (best?.score ?? -Infinity)) best = { x, z, score };
  }
  return best && { x: best.x, z: best.z };
}

/** An open place under a tree that sheds leaves, or else beside any plant, some way from the hedgehog and on the side from which the player last looked. */
function findLeaves(state: JarState, hedgehog: Item, water: number | undefined, others: readonly Find[], seed: number): { x: number; z: number; plant: ItemKind | null } | undefined {
  const { soil, view } = state;
  const random = createRandom(seed);
  const [towardsX, towardsZ] = [Math.sin(view.azimuth), Math.cos(view.azimuth)];
  const size = bedSize(hedgehog);
  const room = ROOM * size;
  let best: { x: number; z: number; plant: ItemKind | null; score: number } | undefined;
  const look = (x: number, z: number, plant: ItemKind | null, worth: number) => {
    const away = Math.hypot(x - hedgehog.x, z - hedgehog.z);
    if (away < (RIM * 1.4 + ROOM) * size || !isOpen(state, water, x, z) || others.some((find) => Math.hypot(find.x - x, find.z - z) < room + 0.1)) return;
    const around = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + Math.cos(i * 0.785) * room * 0.8, z + Math.sin(i * 0.785) * room * 0.8] as const);
    const open = around.filter(([ax, az]) => isOpen(state, water, ax, az)).length / around.length;
    const heights = around.map(([ax, az]) => soilHeight(soil, ax, az));
    const slope = (Math.max(...heights) - Math.min(...heights)) / (1.6 * room);
    if (open < 0.6 || slope > STEEPEST) return;
    const score = worth + open * 1.5 - slope - Math.abs(away - 0.65) * 0.8 + (x * towardsX + z * towardsZ);
    if (!best || score > best.score) best = { x, z, plant, score };
  };
  for (const item of state.items) {
    if (!isPlant(item.kind) || growthAt(looksAge(item)) < 0.3) continue;
    const sheds = SHEDS.has(item.kind);
    const worth = sheds ? 1.2 : SPECIES.get(item.kind)?.group === "trees" ? 0.7 : 0;
    for (let i = 0; i < 24; i++) {
      const angle = random() * Math.PI * 2;
      const far = Math.min(covers(item), 0.3) * 0.6 + room * (0.6 + random() * 0.7);
      look(whole(item.x + Math.sin(angle) * far), whole(item.z + Math.cos(angle) * far), sheds ? item.kind : null, worth);
    }
  }
  for (let i = 0; i < 60; i++) {
    const [angle, far] = [random() * Math.PI * 2, 0.4 + random() * 0.6];
    look(whole(hedgehog.x + Math.sin(angle) * far), whole(hedgehog.z + Math.cos(angle) * far), null, -0.5);
  }
  return best && { x: best.x, z: best.z, plant: best.plant };
}
