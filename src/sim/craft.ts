import { belongs, covers, type Find } from "./finds";
import { DAY_MS } from "./growth";
import { reachOf, type Item } from "./items";
import { createRandom, deriveSeed, type Random } from "./random";
import { soilHeight } from "./soil";
import type { JarState } from "./state";
import { fromCore } from "./vessel";

/** Whoever comes back after this long finds the next step. However long it was, it is only one, so that nobody misses any. */
export const NEXT_AFTER = DAY_MS / 3;
/** The steps of the mouse's boat: a walnut shell, set upright, with its mast, with its sail, and ready with a lamp. */
export const STEPS = 5;
/** Half the length of the boat, for a mouse of the usual size. */
export const HALF = 0.17;
/** Room for the boat and what lies around it. */
const ROOM = 0.21;
const STEEPEST = 0.42;
/** The boat needs this much water under it. */
const DEEP = 0.05;
/** So far apart are the places on the water that are looked at. */
const APART = 0.03;

const MOUSE = /^ornament-mouse-/;

/** Whose story it is: a mouse that stands on the ground, and not one on a chair if there is another. */
export const teller = ({ items }: Pick<JarState, "items">): Item | undefined => {
  const mice = items.filter(({ model }) => MOUSE.test(model ?? ""));
  return mice.find(({ lift, model }) => Math.abs(lift) < 0.05 && model !== "ornament-mouse-sipping") ?? mice[0];
};

/** How large what somebody makes is. It fits whoever made it. */
export const sizeOf = ({ scale }: Pick<Item, "scale">): number => Math.min(Math.max(scale, 0.75), 1.4) * 0.82;

const isBoat = ({ what }: Find): boolean => what === "boat";

/** What there is of the story so far, the first step first. */
export const traces = (state: Pick<JarState, "finds" | "items">): Find[] =>
  state.finds.filter((find) => isBoat(find) && belongs(find, state)).sort((one, other) => one.born - other.born);

/**
 * Goes one step on with the story when somebody comes back after `away`, and
 * returns whether it did. Each step is a find of its own in the save, so an
 * older version only leaves them out. Where the player has put something in the
 * way, it all moves to another place.
 */
export function goOn(state: JarState, water: number | undefined, away: number): boolean {
  if (away < NEXT_AFTER) return false;
  const others = state.finds.filter((find) => !isBoat(find));
  const mouse = teller(state);
  let done = traces(state);
  // Whoever it belonged to may be gone, and another begins anew.
  if (!mouse || done.some(({ by }) => by !== mouse.id)) done = [];
  if (!mouse) {
    if (others.length === state.finds.length) return false;
    state.finds = others;
    return true;
  }
  const size = sizeOf(mouse);
  const seed = deriveSeed(mouse.seed, 0xb0a7);
  const random = createRandom(deriveSeed(seed, Math.floor(state.age / 1000)));
  const free = (x: number, z: number) => isFree(state, others, x, z, ROOM * size, mouse);
  const last = done.at(-1);
  if (done.length === STEPS) {
    if (last && afloat(state, water, last, size)) return false;
    // Its water is gone or somebody built there. On land it goes back to where it was made.
    if (last && last.x === done[0]!.x && last.z === done[0]!.z && free(last.x, last.z)) return false;
    done.pop();
  }
  let at: { x: number; z: number } | undefined = done[0];
  if (!at || !free(at.x, at.z)) at = place(state, mouse, water, random, size, others);
  if (!at) return false;
  const { x, z } = at;
  const kept = done.map((find) => (find.x === x && find.z === z ? find : { ...find, x, z }));
  const launched = kept.length === STEPS - 1 ? shore(state, water, at, size, others) : undefined;
  state.finds = [...others, ...kept, { what: "boat", by: mouse.id, plant: null, ...(launched ?? { x, z }), seed, born: state.age }];
  return true;
}

function isFree({ soil, items }: JarState, others: readonly Find[], x: number, z: number, room: number, mouse: Item): boolean {
  return (
    fromCore(soil.vessel, x, z) < soil.vessel.innerRadius - room * 0.95 &&
    // It may stand close to whoever makes it.
    items.every((item) => Math.hypot(item.x - x, item.z - z) > covers(item) * (item === mouse ? 0.75 : 1) + room * (item === mouse ? 0.72 : 0.85)) &&
    others.every((find) => Math.hypot(find.x - x, find.z - z) > room * 0.8)
  );
}

const depthAt = ({ soil }: JarState, water: number | undefined, x: number, z: number): number => (water === undefined ? -Infinity : water - soilHeight(soil, x, z));

const afloat = (state: JarState, water: number | undefined, { x, z }: Find, size: number): boolean =>
  depthAt(state, water, x, z) > DEEP && state.items.every((item) => Math.hypot(item.x - x, item.z - z) > reachOf(item) + HALF * size * 0.5);

const whole = (value: number) => Math.round(value * 1000) / 1000;

/** A dry and fairly level place beside the mouse, on the side from which the player last looked. */
function place(state: JarState, mouse: Item, water: number | undefined, random: Random, size: number, others: readonly Find[]): { x: number; z: number } | undefined {
  const [towardsX, towardsZ] = [Math.sin(state.view.azimuth), Math.cos(state.view.azimuth)];
  const step = HALF * size;
  let best: { x: number; z: number; score: number } | undefined;
  for (let i = 0; i < 160; i++) {
    const angle = random() * Math.PI * 2;
    const away = reachOf(mouse) + ROOM * size * 0.75 + random() * 0.4;
    const [x, z] = [whole(mouse.x + Math.sin(angle) * away), whole(mouse.z + Math.cos(angle) * away)];
    if (!isFree(state, others, x, z, ROOM * size, mouse) || depthAt(state, water, x, z) > -0.03) continue;
    const { soil } = state;
    const slope = Math.hypot(soilHeight(soil, x + step, z) - soilHeight(soil, x - step, z), soilHeight(soil, x, z + step) - soilHeight(soil, x, z - step)) / (2 * step);
    if (slope > STEEPEST) continue;
    const score = (Math.sin(angle) * towardsX + Math.cos(angle) * towardsZ) * 0.5 + (x * towardsX + z * towardsZ) * 0.4 - away - slope;
    if (!best || score > best.score) best = { x, z, score };
  }
  return best && { x: best.x, z: best.z };
}

/** Where the boat floats: the nearest open water, if the jar has any. It looks everywhere, because a pond with lilies has few free places. */
function shore(state: JarState, water: number | undefined, from: { x: number; z: number }, size: number, others: readonly Find[]): { x: number; z: number } | undefined {
  if (water === undefined) return undefined;
  const { vessel } = state.soil;
  const room = HALF * size;
  const cells = Math.ceil((vessel.innerRadius * 2) / APART);
  let best: { x: number; z: number; away: number } | undefined;
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const [x, z] = [whole(from.x + i * APART), whole(from.z + j * APART)];
      const away = Math.hypot(i, j);
      if ((best && away >= best.away) || fromCore(vessel, x, z) > vessel.innerRadius - room * 1.3 || depthAt(state, water, x, z) < DEEP) continue;
      const deep = [[room, 0], [-room, 0], [0, room], [0, -room]].every(([dx, dz]) => depthAt(state, water, x + dx!, z + dz!) > DEEP * 0.6);
      if (!deep) continue;
      if (state.items.some((item) => Math.hypot(item.x - x, item.z - z) < reachOf(item) + room * 0.9) || others.some((find) => Math.hypot(find.x - x, find.z - z) < room)) continue;
      best = { x, z, away };
    }
  }
  return best && { x: best.x, z: best.z };
}
