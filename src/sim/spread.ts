import { groundHeight, type Ground } from "./ground";
import { DAY_MS } from "./growth";
import { isPlant, type Item } from "./items";
import { groundAt, OWN_GROUND, type Layer } from "./layers";
import { ease } from "./math";
import type { Trail } from "./path";
import { createRandom, deriveSeed } from "./random";
import { soilHeight } from "./soil";
import { SPECIES } from "./species";
import { fromCore } from "./vessel";

/** One small flower of those that spread around a plant. */
export interface Sprig {
  x: number;
  z: number;
  /** Which plant's it is, to keep to one colour. */
  by: number;
  seed: number;
  /** How far it has come up, from 0 to 1. */
  open: number;
}

/** The first show when a plant has nearly grown up, with some plants sooner than others, so that there is something new every few days. */
const BEGINS = { from: 7 * DAY_MS, to: 16 * DAY_MS };
/** From the first to the last around one plant. */
const TAKES = 18 * DAY_MS;
/** Around one plant, and in a whole jar. */
const EACH = 42;
const MOST_PLANTS = 9;
/** Around how many places beside a plant they gather, and how closely. */
const GROUPS = 3;
/** So many places are looked at to find those that are free. */
const LOOKED_AT = 9;
const CLOSE = 0.13;
/** How far from the foot. */
const NEAR = 0.1;
const FAR = 0.62;
const FROM_GLASS = 0.09;
const FROM_WATER = 0.02;
const FROM_TRAIL = 0.09;
const STEEPEST = 0.7;
const APART = 0.035;

/** The ground they may spread on. */
export interface OpenGround extends Ground {
  layers: readonly Layer[];
  trails: readonly Trail[];
  water: number | undefined;
}

/**
 * Small flowers that spread over the bare ground around grown plants in their
 * second to sixth week. They stay lower than anything that is planted. All of
 * it follows from the plants, so nothing about it is saved, and the older the
 * plants are, the further it has come: none goes again while time passes.
 */
export function spreadOf(items: readonly Item[], ground: OpenGround): Sprig[] {
  const { soil } = ground;
  const plants = items.filter((item) => isPlant(item.kind) && item.lift >= 0 && SPECIES.get(item.kind)!.group !== "ground cover" && SPECIES.get(item.kind)!.floats === undefined).slice(0, MOST_PLANTS);
  const coming: (Sprig & { ago: number })[] = [];
  const trodden = ground.trails.flatMap(({ places }) => places);
  const isFree = (x: number, z: number): boolean => {
    if (fromCore(soil.vessel, x, z) > soil.vessel.innerRadius - FROM_GLASS) return false;
    const height = soilHeight(soil, x, z);
    if (ground.water !== undefined && height < ground.water + FROM_WATER) return false;
    if (groundHeight(ground, x, z) - height > 0.01) return false;
    if (Math.hypot(soilHeight(soil, x + 0.04, z) - soilHeight(soil, x - 0.04, z), soilHeight(soil, x, z + 0.04) - soilHeight(soil, x, z - 0.04)) / 0.08 > STEEPEST) return false;
    if (groundAt(ground, x, z) !== OWN_GROUND) return false;
    if (items.some((item) => Math.hypot(item.x - x, item.z - z) < 0.05)) return false;
    for (let i = 0; i < trodden.length; i += 2) if (Math.hypot(trodden[i]! - x, trodden[i + 1]! - z) < FROM_TRAIL) return false;
    return true;
  };
  for (const { id, seed, age, x: fromX, z: fromZ } of plants) {
    const random = createRandom(deriveSeed(seed, 0x5b1));
    const begins = BEGINS.from + (BEGINS.to - BEGINS.from) * random();
    if (age <= begins) continue;
    const groups = Array.from({ length: LOOKED_AT }, () => ({ angle: random() * Math.PI * 2, out: NEAR + (FAR - NEAR) * random() }))
      .filter(({ angle, out }) => isFree(fromX + Math.cos(angle) * out, fromZ + Math.sin(angle) * out))
      .slice(0, GROUPS);
    if (groups.length === 0) continue;
    const spots = Array.from({ length: EACH }, (_, i) => {
      const { angle, out } = groups[i % groups.length]!;
      // More of them in the middle of a group than at its edge.
      const [turn, away] = [random() * Math.PI * 2, CLOSE * (random() + random())];
      const x = fromX + Math.cos(angle) * out + Math.cos(turn) * away;
      const z = fromZ + Math.sin(angle) * out + Math.sin(turn) * away;
      return { x, z, by: id, seed: Math.floor(random() * 2 ** 32), far: Math.hypot(x - fromX, z - fromZ) + random() * 0.12 };
    }).sort((one, other) => one.far - other.far);
    for (const [i, { x, z, by, seed }] of spots.entries()) {
      const born = begins + (i / EACH) * TAKES;
      if (age > born) coming.push({ x, z, by, seed, open: ease(born, born + 3 * DAY_MS, age), ago: age - born });
    }
  }
  // Whichever was there first keeps its place, so that none has to go when its neighbour comes.
  const sprigs: Sprig[] = [];
  for (const { ago: _, ...sprig } of coming.sort((one, other) => other.ago - one.ago)) {
    if (sprigs.some(({ x, z }) => Math.hypot(sprig.x - x, sprig.z - z) < APART) || !isFree(sprig.x, sprig.z)) continue;
    sprigs.push(sprig);
  }
  return sprigs;
}
