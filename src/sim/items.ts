import { footprintOf } from "./footprints";
import { createRandom, deriveSeed } from "./random";
import { soilHeight, type Soil } from "./soil";
import { SPECIES } from "./species";
import type { Cut } from "./shapes/cut";
import type { Snip } from "./shapes/snip";
import type { JarState } from "./state";
import { fromCore, pullIn, type Vessel } from "./vessel";

/** Where the player put something. Nothing but the player ever changes this. */
export interface Placement {
  x: number;
  z: number;
  /** Turn around the upright axis, in radians. */
  turn: number;
  scale: number;
  /**
   * How far the player tipped it over, as angles towards its own right and its
   * own front, in radians. Null when it lies however it comes to rest.
   */
  tilt: Tilt | null;
  /** How far it was lifted from where it rests, or buried when below 0. */
  lift: number;
}

export type Tilt = readonly [right: number, front: number];

export interface Item extends Placement {
  id: number;
  kind: ItemKind;
  /** Decides what this particular one looks like. */
  seed: number;
  /** How long it has been growing, in milliseconds. Things that do not grow stay at 0. */
  age: number;
  /** How old it was when the player put it in, or null for what came with the jar or by itself. */
  put: number | null;
  /** A trimmed plant looks no older than this, in milliseconds. Its age still goes on. */
  trim: number | null;
  /** How far moss has grown over something stiff, from 0 to 1. */
  moss: number;
  /** The shape a plant is kept to, or null when it grows as it likes. */
  cut: Cut | null;
  /** Where scissors took something off, from the oldest to the latest. */
  snips: readonly Snip[];
  /** The ready-made model it is drawn with, such as "rock-river-tall". Null when it is made in code. */
  model: string | null;
  /** Things with the same number are chosen and moved together. */
  group: number | null;
}

/** Things that lie where they are put and never grow. */
export type StiffKind = "rock" | "wood" | "ornament";

/** A stiff kind, or the name of one of the `SPECIES`. */
export type ItemKind = string;

export const isPlant = (kind: ItemKind): boolean => SPECIES.has(kind);

type Outline = readonly (readonly [x: number, z: number])[];

const oval = (halfWidth: number, halfDepth: number): Outline =>
  Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2;
    return [Math.cos(angle) * halfWidth, Math.sin(angle) * halfDepth] as const;
  });

/** Like an oval, but nearly as deep at its ends as in the middle. */
const bar = (halfWidth: number, halfDepth: number): Outline =>
  oval(1, 1).map(([x, z]) => {
    const size = (x ** 8 + z ** 8) ** (-1 / 8);
    return [x * size * halfWidth, z * size * halfDepth] as const;
  });

const MIDDLE: Outline = [[0, 0]];

const STIFF: Record<StiffKind, Outline> = {
  rock: oval(0.3, 0.26),
  wood: bar(0.56, 0.13),
  ornament: oval(0.2, 0.2),
};

/**
 * The ground each kind covers at normal size, which has to stay inside the
 * glass. For plants this is only the foot, because their leaves bend at the glass.
 */
const OUTLINES: ReadonlyMap<ItemKind, Outline> = new Map([
  ...Object.entries(STIFF),
  ...[...SPECIES].map(([kind, { foot }]) => [kind, oval(foot, foot)] as const),
]);

export const isItemKind = (value: unknown): value is ItemKind =>
  typeof value === "string" && OUTLINES.has(value);

function outlineOf(kind: ItemKind, model?: string | null): Outline {
  const outline = footprintOf(model)?.outline ?? OUTLINES.get(kind);
  if (!outline) throw new Error(`item kind ${kind} is unknown`);
  return outline;
}

export const SCALE = { smallest: 0.6, largest: 1.7 } as const;
export const LIFT = { lowest: -0.45, highest: 1.4 } as const;
/** The furthest something can be tipped. A plant keeps its foot in the ground. */
export const mostTilt = (kind: ItemKind): number => (isPlant(kind) ? 1.2 : 3.1);

/** The nearest tilt that is allowed. */
function fitTilt(kind: ItemKind, tilt: Tilt | null): Tilt | null {
  if (!tilt) return null;
  const lean = Math.hypot(...tilt);
  const part = Math.min(1, mostTilt(kind) / (lean || 1));
  return [tilt[0] * part, tilt[1] * part];
}

/** The nearest placement to the one asked for that is allowed: a sensible size, and inside the glass. */
export function fitPlacement(vessel: Vessel, kind: ItemKind, wanted: Placement, model?: string | null): Placement {
  const scale = Math.min(Math.max(wanted.scale, SCALE.smallest), SCALE.largest);
  const cos = Math.cos(wanted.turn) * scale;
  const sin = Math.sin(wanted.turn) * scale;
  // Something tipped over covers other ground, which `ground.ts` looks at.
  const outline = wanted.tilt && !isPlant(kind) ? MIDDLE : outlineOf(kind, model);
  let { x, z } = wanted;
  // Each round pushes the point that is furthest out back to the glass.
  for (let round = 0; round < 100; round++) {
    let furthest = vessel.innerRadius;
    let pushX = 0;
    let pushZ = 0;
    for (const [px, pz] of outline) {
      const pointX = x + px * cos + pz * sin;
      const pointZ = z - px * sin + pz * cos;
      const distance = fromCore(vessel, pointX, pointZ);
      if (distance > furthest) {
        furthest = distance;
        const [inX, inZ] = pullIn(vessel, pointX, pointZ, vessel.innerRadius);
        pushX = pointX - inX;
        pushZ = pointZ - inZ;
      }
    }
    if (furthest === vessel.innerRadius) break;
    x -= pushX;
    z -= pushZ;
  }
  return {
    x,
    z,
    turn: wanted.turn,
    scale,
    tilt: fitTilt(kind, wanted.tilt),
    lift: Math.min(Math.max(wanted.lift, LIFT.lowest), LIFT.highest),
  };
}

/** One of the models that the jar has fewest of, so that things placed in a row differ. */
function pickModel(state: JarState, seed: number, models: readonly string[]): string | null {
  const count = (name: string) => state.items.filter(({ model }) => model === name).length;
  const fewest = Math.min(...models.map(count));
  const rare = models.filter((name) => count(name) === fewest);
  // A seed of its own, because the first draws of neighbouring items are alike.
  return rare[Math.floor(createRandom(deriveSeed(seed, 1))() * rare.length)] ?? null;
}

/** Models with a face, a door or another side to be seen from. All of them are made to look along z. */
const FRONTS = /^ornament-(barrow|beehive|boots|cottage|door|frog|hedgehog|lighthouse|mouse|signpost|skull|tent|tortoise|windmill)-/;

/** How something turns to be seen from its front by whoever looks from this side, or nothing when it has none. Each turns a little differently. */
export function turnTowards({ model, seed }: Pick<Item, "model" | "seed">, azimuth: number): number | undefined {
  if (!FRONTS.test(model ?? "")) return undefined;
  return azimuth + (createRandom(deriveSeed(seed, 2))() - 0.5) * 0.7;
}

/** The side from which its front is seen, as an angle around the jar, or nothing when it has none. */
export const frontOf = ({ model, turn }: Pick<Item, "model" | "turn">): number | undefined => (FRONTS.test(model ?? "") ? turn : undefined);

/** The next item of a kind, not yet in the jar. Each comes turned and sized a little differently, as one of the models on offer. */
export function nextItem(
  state: JarState,
  kind: ItemKind,
  wanted: Partial<Placement> = {},
  models: readonly string[] = [],
): Item {
  const seed = deriveSeed(state.seed, state.nextId);
  const random = createRandom(seed);
  const turn = random() * Math.PI * 2;
  const scale = 0.85 + random() * 0.3;
  const model = pickModel(state, seed, models);
  return {
    id: state.nextId,
    kind,
    seed,
    age: 0,
    trim: null,
    put: null,
    cut: null,
    snips: [],
    moss: 0,
    model,
    group: null,
    ...fitPlacement(state.soil.vessel, kind, { x: 0, z: 0, turn, scale, tilt: null, lift: 0, ...wanted }, model),
  };
}

export function placeItem(state: JarState, item: Item): void {
  state.items.push(item);
  state.nextId = Math.max(state.nextId, item.id + 1);
}

export function findItem(state: JarState, id: number): Item | undefined {
  return state.items.find((item) => item.id === id);
}

export const placementOf = ({ x, z, turn, scale, tilt, lift }: Placement): Placement => ({
  x,
  z,
  turn,
  scale,
  tilt,
  lift,
});

/** Whether two placements are the same in every way. */
export const samePlacement = (a: Placement, b: Placement): boolean =>
  a.x === b.x &&
  a.z === b.z &&
  a.turn === b.turn &&
  a.scale === b.scale &&
  a.lift === b.lift &&
  a.tilt?.[0] === b.tilt?.[0] &&
  a.tilt?.[1] === b.tilt?.[1];

/** Which way the top points after a tilt, before the turn. */
export function tiltedUp([right, front]: Tilt): [x: number, y: number, z: number] {
  const lean = Math.hypot(right, front);
  const across = lean < 1e-9 ? 0 : Math.sin(lean) / lean;
  return [right * across, Math.cos(lean), front * across];
}

/** The tilt that makes the top point this way. */
export function tiltOf([x, y, z]: readonly [number, number, number]): Tilt {
  const lean = Math.acos(Math.min(Math.max(y, -1), 1));
  const across = Math.hypot(x, z);
  return across < 1e-9 ? [0, 0] : [(x / across) * lean, (z / across) * lean];
}

/** The distance from an item's middle to its furthest edge. */
export const reachOf = ({ kind, scale, model }: Item): number =>
  scale * Math.max(...outlineOf(kind, model).map(([x, z]) => Math.hypot(x, z)));

/** Where the rocks stand, largest first, and the ground each of them covers. */
export const rocksIn = ({ items }: JarState): { x: number; z: number; radius: number }[] =>
  items
    .filter(({ kind }) => kind === "rock")
    .map((item) => ({ x: item.x, z: item.z, radius: reachOf(item) * 0.85 }))
    .sort((a, b) => b.radius - a.radius);

/** The plants in the jar, by their ids. */
export const plantsIn = ({ items }: JarState): number[] =>
  items.filter(({ kind }) => isPlant(kind)).map(({ id }) => id);

/** Height always comes from the soil, so reshaping it carries everything along. */
export function restingHeight(soil: Soil, { x, z }: Placement): number {
  return soilHeight(soil, x, z);
}
