import { ABOVE_WATER, darkMoss, openFlowers, shoreOf, type Lately } from "./draws";
import { groundHeight, type Ground, type Layout } from "./ground";
import { growthAt, looksAge } from "./growth";
import { isPlant, type Item } from "./items";
import { createRandom, deriveSeed, type Random } from "./random";
import { itemShape } from "./shapes";
import { fitPlant } from "./shapes/fit";
import { between, clamp, ease, scale } from "./shapes/kit";
import type { Vec3 } from "./shapes/shape";
import { SPECIES } from "./species";
import { fromCore } from "./vessel";
import type { SeasonName } from "./season";
import type { JarState } from "./state";
import { findingOpenness, finish, groundOf, isCover, isMoss, layingSurface, layOutItems, onWater, type Openness, type Surface } from "./surface";
import { detour, evenly, insideAt, lay, onCushion, timeWalk, type Foot, type Pace, type Spot, type Walk } from "./walk";

export type WalkerKind = "snail" | "beetle" | "ladybird";
export type FlierKind = "moth" | "butterfly" | "damselfly";

/**
 * Small creatures that turn up by themselves. Who is there and what it does all
 * day follows from the jar's seed, what grows in it and the day, so nothing
 * about them is saved. They only ever look at the jar and never change it.
 */
export type Visitor =
  | { kind: WalkerKind; seed: number; walk: Walk }
  | { kind: FlierKind; seed: number; rests: Rests }
  /** It stays in its corner, and shines when it is dark. */
  | { kind: "glow-worm"; seed: number; spot: Spot };

/** The plants something with wings goes to, one after the other. */
export interface Rests {
  /** The plants' ids. */
  on: readonly number[];
  /** When it leaves each, in seconds from the start of the round. */
  leaves: readonly number[];
  start: number;
  /** It sits on the flowers at the top, and not on a leaf. */
  drinks?: true;
}

/** True to scale: one unit is ten centimetres. */
export const LENGTH: Record<WalkerKind, number> = { snail: 0.12, beetle: 0.08, ladybird: 0.055 };

/** Without `Lately`, a damselfly comes only to these. */
const WATER_PLANTS = ABOVE_WATER.filter((kind) => kind !== "papyrus");
/** Never more than this many at once. Glow-worms are as still as the moss and do not count. */
const MOST = 3;

const PACE: Record<WalkerKind, Pace> = {
  // Three minutes to cross a cushion of moss.
  snail: { speed: 0.004, stretch: [0.25, 0.8], rest: [100, 420] },
  beetle: { speed: 0.035, stretch: [0.12, 0.45], rest: [40, 200] },
  ladybird: { speed: 0.022, stretch: [0.08, 0.3], rest: [30, 160] },
};
const GAP = 0.015;

/** The jar as it was when the day began, so that nobody comes or goes in the middle of it. */
function atDawn({ items }: JarState, sinceDawn: number): Item[] {
  return items
    .filter(({ kind, age }) => !isPlant(kind) || age >= sinceDawn)
    .map((item) => (isPlant(item.kind) ? { ...item, age: item.age - sinceDawn } : item));
}

/**
 * Today's visitors. `day` counts the player's days, and `sinceDawn` is how many
 * milliseconds of it have passed. In winter only the moth is about, and what
 * needs warmth comes in spring and summer. Nobody walks where `water` stands.
 */
export const visitorsOf = (state: JarState, day: number, sinceDawn: number, season: SeasonName = "summer", water?: number, lately?: Lately): Visitor[] =>
  finish(invitingVisitors(state, day, sinceDawn, season, layOutItems(state.soil, state.items, water), water, lately));

/**
 * The same, stopping often so that it can be spread over several frames.
 * `layout` is how the stiff things in the jar lie. With `lately`, what the
 * player has built decides who comes, and chance only leaves a quiet day now
 * and then. Without it, chance decides more.
 */
export function* invitingVisitors(
  state: JarState,
  day: number,
  sinceDawn: number,
  season: SeasonName,
  layout: Layout,
  water?: number,
  lately?: Lately,
): Generator<void, Visitor[]> {
  const winter = season === "winter";
  const warm = season === "spring" || season === "summer";
  const items = atDawn(state, sinceDawn);
  const plants = items.filter(({ kind }) => isPlant(kind));
  const grown = (some: readonly Item[]) => some.reduce((sum, item) => sum + growthAt(item.age), 0);
  const inGroup = (...groups: string[]) => plants.filter(({ kind }) => groups.includes(SPECIES.get(kind)!.group));
  const damp = grown(inGroup("ground cover", "ferns and leaves", "fungi"));
  // Many water plants stand under water, where no moth goes.
  const tall = plants.filter((item) => !isCover(item) && SPECIES.get(item.kind)!.group !== "water");
  const homes = items.filter(({ kind }) => kind === "wood" || kind === "rock");
  const wood = homes.filter(({ kind }) => kind === "wood");

  const today = deriveSeed(state.seed, day);
  const comes = (visitor: number, chance: number) => createRandom(deriveSeed(today, visitor))() < chance;
  // Fresh mist brings the snail out wherever there is something green.
  const snail = !winter && (lately ? comes(1, lately.misted ? ease(0, 1, grown(plants)) : 0.25 * ease(0, 3, damp)) : comes(1, 0.62 * ease(0, 3, damp)));
  const homely = lately ? [0.85, 0.2] : [0.55, 0.35];
  const beetle = !winter && homes.length > 0 && comes(2, homely[wood.length ? 0 : 1]! * ease(0, 3, grown(plants)));
  const shore = lately ? shoreOf(state.soil, items, water) : plants.filter(({ kind }) => WATER_PLANTS.includes(kind));
  const flowers = lately ? openFlowers(items) : [];
  const fliers: { kind: FlierKind; to: readonly Item[] }[] = [];
  if (lately) {
    if (warm && shore.length > 0 && comes(5, 0.9)) fliers.push({ kind: "damselfly", to: shore });
    if (warm && flowers.length > 0 && comes(6, 0.9)) fliers.push({ kind: "butterfly", to: flowers });
    if (fliers.length === 0 && tall.length > 0 && comes(3, 0.3 * ease(0, 3, grown(tall)))) fliers.push({ kind: "moth", to: tall });
  } else if (comes(3, 0.55 * ease(0, 3, grown(tall) + grown(shore) + grown(inGroup("flowers"))))) {
    const kind =
      warm && shore.length > 0 && comes(5, tall.length > 0 ? 0.6 : 1)
        ? "damselfly"
        : warm && comes(6, 0.6 * ease(0, 2, grown(inGroup("grasses", "flowers", "trees", "dry"))))
          ? "butterfly"
          : "moth";
    fliers.push({ kind, to: kind === "damselfly" ? shore : tall });
  }
  const glows = lately !== undefined && warm && plants.some(isMoss);
  if (!snail && !beetle && !glows && fliers.length === 0) return [];

  const visitors: Visitor[] = [];
  // The same snail comes back, so its looks do not depend on the day.
  const own = (visitor: number) => ({ seed: deriveSeed(state.seed, 7000 + visitor), random: createRandom(deriveSeed(today, visitor + 10)) });
  const corners: Visitor[] = [];
  if (snail || beetle || glows) {
    const surface = yield* layingSurface(layout, items);
    const open = yield* findingOpenness(layout, surface, items);
    const feet = feetOf(items);
    if (snail) {
      const { seed, random } = own(1);
      const walk = yield* snailWalk(surface, feet, open, water, random);
      if (walk) visitors.push({ kind: "snail", seed, walk });
    }
    if (glows) {
      const { seed } = own(7);
      const spots = yield* darkMoss(surface, open, water, feet);
      spots.forEach((spot, i) => corners.push({ kind: "glow-worm", seed: deriveSeed(seed, i), spot }));
    }
    if (beetle && visitors.length + fliers.length < MOST) {
      // Ladybirds like it green and airy, and beetles do not mind.
      const kind = comes(4, 0.6 * ease(0, 2, grown(inGroup("grasses", "flowers", "trees")))) ? "ladybird" : "beetle";
      const { seed, random } = own(kind === "ladybird" ? 4 : 2);
      const walk = yield* beetleWalk(surface, feet, homes, open, water, PACE[kind], random);
      if (walk) visitors.push({ kind, seed, walk });
    }
  }
  for (const { kind, to } of fliers) {
    const { seed, random } = own({ moth: 3, damselfly: 5, butterfly: 6 }[kind]);
    visitors.push({ kind, seed, rests: { ...restsOn(to, random), ...(kind === "butterfly" && lately && { drinks: true as const }) } });
  }
  return [...visitors, ...corners];
}

/** The feet of plants that stand up, which walkers go around. */
export const feetOf = (items: readonly Item[]): Foot[] =>
  items
    .filter((item) => isPlant(item.kind) && !isCover(item))
    .map(({ kind, x, z, scale: size }) => ({ x, z, radius: SPECIES.get(kind)!.foot * size + 0.045 }));

const isDry = (way: readonly Vec3[], water = -Infinity) => way.every(([, y]) => y > water + 0.012);

/** Of many ways around the jar, the one with the most moss and the fewest leaves overhead. */
function* snailWalk(
  surface: Surface,
  feet: readonly Foot[],
  open: Openness,
  water: number | undefined,
  random: Random,
): Generator<void, Walk | undefined> {
  let best: { score: number; loop: Spot[]; way: Vec3[] } | undefined;
  // Around a pond only small rounds on the shore stay dry.
  const pond = water !== undefined;
  for (let tries = 0; tries < (pond ? 80 : 24); tries++) {
    const [middle, wide] = [random() * Math.PI * 2, between(random, 0, pond ? 0.85 : 0.35)];
    const size = pond ? between(random, 0.14, 0.6) : between(random, 0.35, 0.78);
    const waves = [2, 3].map((times) => ({ times, by: between(random, 0, 0.2), phase: random() * 6.3 }));
    const direction = random() < 0.5 ? -1 : 1;
    const curve = Array.from({ length: 90 }, (_, i): Spot => {
      const angle = (direction * i * Math.PI * 2) / 90;
      const radius = size * (1 + waves.reduce((sum, { times, by, phase }) => sum + by * Math.sin(times * angle + phase), 0));
      return [Math.cos(middle) * wide + Math.cos(angle) * radius, Math.sin(middle) * wide + Math.sin(angle) * radius];
    });
    const loop = evenly(detour(surface.soil.vessel, curve, feet), GAP);
    const way = lay(surface, detour(surface.soil.vessel, loop, feet));
    if (!isDry(way, water)) {
      yield;
      continue;
    }
    let score = 0;
    way.forEach(([x, y, z], i) => {
      const climb = Math.abs(way[(i + 1) % way.length]![1] - y) / GAP;
      score += (onCushion(surface, [x, z]) ? 0.7 : 0) + open(x, z) - clamp(climb - 1.5, 0, 4) * 0.4;
    });
    score /= way.length;
    if (!best || score > best.score) best = { score, loop, way };
    yield;
  }
  return best && timeWalk(best.loop, best.way, PACE.snail, open, random);
}

/** Along the top of the piece of wood or the rock where it is best seen. It likes wood a little better. */
function* beetleWalk(
  surface: Surface,
  feet: readonly Foot[],
  homes: readonly Item[],
  open: Openness,
  water: number | undefined,
  pace: Pace,
  random: Random,
): Generator<void, Walk | undefined> {
  let best: { score: number; loop: Spot[]; way: Vec3[] } | undefined;
  for (const home of homes) {
    const loop = ridgeOf(surface, home);
    const way = lay(surface, detour(surface.soil.vessel, loop, feet));
    if (!isDry(way, water)) continue;
    const seen = way.reduce((sum, [x, , z]) => sum + open(x, z), 0) / way.length;
    const score = seen + (home.kind === "wood" ? 0.25 : 0) + random() * 0.3;
    if (!best || score > best.score) best = { score, loop, way };
    yield;
  }
  return best && timeWalk(best.loop, best.way, pace, open, random);
}

/** A narrow loop along the top of something. */
function ridgeOf(surface: Surface, home: Item): Spot[] {
  const [length, depth] = home.kind === "wood" ? [0.5, 0.13] : [0.2, 0.16];
  const [cos, sin] = [Math.cos(home.turn) * home.scale, Math.sin(home.turn) * home.scale];
  const place = (a: number, b: number): Spot => [home.x + a * cos + b * sin, home.z + b * cos - a * sin];
  const rise = ([x, z]: Spot) => groundHeight(surface, x, z) - groundHeight({ soil: surface.soil }, x, z);
  const ridge = Array.from({ length: 21 }, (_, i) => {
    const a = (i / 10 - 1) * length;
    let top = { a, b: 0, height: -1 };
    for (let k = -8; k <= 8; k++) {
      const b = (k / 8) * depth;
      const height = rise(place(a, b)) - Math.abs(b) * 0.2;
      if (height > top.height) top = { a, b, height };
    }
    return top;
  });
  // Only the part that is well off the ground, and not its rounded ends.
  const highest = Math.max(...ridge.map(({ height }) => height));
  const middle = ridge.findIndex(({ height }) => height === highest);
  let [first, last] = [middle, middle];
  const high = (i: number) => (ridge[i]?.height ?? 0) > highest * 0.55;
  while (high(first - 1)) first--;
  while (high(last + 1)) last++;
  if (last - first > 4) [first, last] = [first + 1, last - 1];
  const top = ridge.slice(first, last + 1);
  const calm = top.map(({ a }, i) => {
    const near = top.slice(Math.max(i - 2, 0), i + 3);
    return { a, b: near.reduce((sum, { b }) => sum + b, 0) / near.length };
  });
  const lane = 0.014 / home.scale;
  const curve = [
    ...calm.map(({ a, b }) => place(a, b + lane)),
    ...calm.reverse().map(({ a, b }) => place(a, b - lane)),
  ];
  return evenly(curve, GAP / 2);
}

function restsOn(tall: readonly Item[], random: Random): Rests {
  // Taller plants first, but not always the same ones.
  const order = tall
    .map((item) => ({ id: item.id, rank: growthAt(looksAge(item)) * item.scale + random() * 0.6 }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 5);
  let time = 0;
  const leaves = order.map(() => (time += between(random, 90, 420)));
  return { on: order.map(({ id }) => id), leaves, start: random() * time };
}

/** Which of its plants it is on. `seconds` count from the start of the day. */
export function restAt({ leaves, start }: Rests, seconds: number): number {
  const time = (start + seconds) % leaves.at(-1)!;
  return leaves.findIndex((leaving) => time < leaving);
}

export interface Perch {
  at: Vec3;
  up: Vec3;
  /** Away from the middle of the plant, as an angle around the upright axis. */
  outward: number;
}

/** A leaf near the top of a plant for something to sit on, the same one for the same seed however the plant grows. One who `drinks` sits on a flower at the very top. */
export function perchOn(item: Item, around: Ground, seed: number, water?: number, drinks = false): Perch | undefined {
  const ground = groundOf(item, around);
  const { vessel } = ground.soil;
  const shape = onWater(itemShape(item.kind, item.seed, looksAge(item)), item, ground, water);
  const { positions, normals } = fitPlant(shape, item, ground);
  const foot = groundHeight(ground, item.x, item.z) + item.lift;
  const angle = createRandom(deriveSeed(seed, item.id))() * Math.PI * 2;
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
  // A leaf lying on the water is as good as one high up.
  const lowest = water === undefined ? 0.05 : Math.max(0.05, water - foot - 0.002);
  let height = 0.05;
  for (let i = 1; i < positions.length; i += 3) height = Math.max(height, positions[i]!);
  // Flowers stand out of a low, open bowl, and whoever drinks goes to them there.
  const highest = drinks && !vessel.closed ? Infinity : vessel.rim - 0.15;
  const found: { score: number; i: number }[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const [px, py, pz] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
    const level = Math.abs(normals[i + 1]!) / (Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1);
    if (level < (drinks ? 0.05 : 0.35) || py < lowest || foot + py > highest) continue;
    if (fromCore(vessel, item.x + px, item.z + pz) > insideAt(vessel, foot + py) - 0.1) continue;
    const out = Math.hypot(px, pz) || 1;
    const score = level * 0.5 - Math.abs(py / height - (drinks ? 1 : 0.9)) * (drinks ? 5 : 1.5) + ((px * dx + pz * dz) / out) * 0.35;
    found.push({ score, i });
  }
  if (found.length === 0) return undefined;
  found.sort((a, b) => b.score - a.score || a.i - b.i);
  // Not under a petal or in the middle of a tuft, if there is a better place.
  const crowded = ({ i }: { i: number }) => {
    let near = 0;
    for (let k = 0; k < positions.length; k += 3) {
      const above = positions[k + 1]! - positions[i + 1]!;
      if (above > 0.012 && above < 0.12 && Math.hypot(positions[k]! - positions[i]!, positions[k + 2]! - positions[i + 2]!) < 0.045) near++;
    }
    return near;
  };
  let best = found[0]!;
  let least = drinks ? 0 : Infinity;
  for (let n = 0; n < found.length && n < 600 && least > 0; n += 12) {
    const near = crowded(found[n]!);
    if (near < least) [best, least] = [found[n]!, near];
  }
  const { i } = best;
  const length = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!) || 1;
  // Leaves are seen from both sides, so the normal may point down.
  const up = scale([normals[i]!, normals[i + 1]!, normals[i + 2]!], (normals[i + 1]! < 0 ? -1 : 1) / length);
  return {
    at: [item.x + positions[i]!, foot + positions[i + 1]!, item.z + positions[i + 2]!],
    up,
    outward: Math.atan2(positions[i + 2]!, positions[i]!),
  };
}

