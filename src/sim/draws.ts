import { growthAt } from "./growth";
import { isPlant, type Item, type ItemKind } from "./items";
import { soilHeight, type Soil } from "./soil";
import { SPECIES } from "./species";
import type { Openness, Surface } from "./surface";
import { fromCore } from "./vessel";
import { onCushion, type Spot } from "./walk";

/** What the player did of late that brings somebody. */
export interface Lately {
  /** The jar was sprayed within the last day. */
  misted: boolean;
}

/** Trees that are in blossom. */
export const BLOSSOMS: ReadonlySet<ItemKind> = new Set(["cherry", "apple"]);
/** Before this a flower is still a bud, and a tree is young. */
const OPEN = 0.6;
/** Plants that stand or float in water where someone can sit on them. */
export const ABOVE_WATER: readonly ItemKind[] = ["reed", "papyrus", "lotus", "water-lily"];
/** This near to water, a plant stands on the shore. */
const SHORE = 0.4;

const isOpen = ({ age }: Item) => growthAt(age) >= OPEN;

/** The flowers that are open, for whoever drinks from them. */
export const openFlowers = (items: readonly Item[]): Item[] =>
  items.filter((item) => isPlant(item.kind) && (SPECIES.get(item.kind)!.group === "flowers" || BLOSSOMS.has(item.kind)) && isOpen(item));

/** The plants beside open water, or in it. */
export function shoreOf(soil: Soil, items: readonly Item[], water: number | undefined): Item[] {
  if (water === undefined) return [];
  const wet = (x: number, z: number) => fromCore(soil.vessel, x, z) < soil.vessel.innerRadius && soilHeight(soil, x, z) < water - 0.01;
  return items.filter((item) => {
    if (!isPlant(item.kind) || !isOpen(item)) return false;
    if (wet(item.x, item.z)) return ABOVE_WATER.includes(item.kind);
    if (SPECIES.get(item.kind)!.group === "ground cover") return false;
    return Array.from({ length: 24 }, (_, i) => i).some((i) => {
      const [angle, far] = [(i / 12) * Math.PI * 2, i < 12 ? SHORE / 2 : SHORE];
      return wet(item.x + Math.cos(angle) * far, item.z + Math.sin(angle) * far);
    });
  });
}

/** Where things rot, which mushrooms need: wood that was laid down, and else the foot of a grown tree. */
export function oldWood(items: readonly Item[]): Item[] {
  const wood = items.filter(({ kind }) => kind === "wood");
  if (wood.length > 0) return wood;
  return items.filter((item) => isPlant(item.kind) && SPECIES.get(item.kind)!.group === "trees" && isOpen(item));
}

/** At least this much of the view from above is closed over a dark corner. */
const SHADED = 0.5;
/** Two corners are this far apart. */
const APART = 0.3;
const MOST_CORNERS = 3;
const STEP = 0.07;

/**
 * Corners where moss lies in the shade of something taller, the darkest first.
 * Each can be looked into from the nearest side of the glass. `open` says how
 * well a place is seen, from 0 to 1.
 */
export function* darkMoss(surface: Surface, open: Openness, water: number | undefined, feet: readonly { x: number; z: number; radius: number }[]): Generator<void, Spot[]> {
  const { vessel } = surface.soil;
  const found: { at: Spot; seen: number }[] = [];
  const [wide, deep] = [vessel.half.x, vessel.half.z];
  for (let x = -wide; x <= wide; x += STEP) {
    for (let z = -deep; z <= deep; z += STEP) {
      if (fromCore(vessel, x, z) > vessel.innerRadius - 0.12 || !onCushion(surface, [x, z])) continue;
      if (water !== undefined && soilHeight(surface.soil, x, z) < water + 0.02) continue;
      if (feet.some((foot) => Math.hypot(foot.x - x, foot.z - z) < foot.radius)) continue;
      const seen = open(x, z);
      if (seen > 0 && seen <= SHADED && open(x, z, Math.atan2(z, x)) === 1) found.push({ at: [x, z], seen });
    }
    yield;
  }
  // Nearer the glass it is easier to come upon.
  const rank = ({ at: [x, z], seen }: (typeof found)[number]) => seen - Math.hypot(x, z) * 0.5;
  found.sort((a, b) => rank(a) - rank(b));
  const corners: Spot[] = [];
  for (const { at } of found) {
    if (corners.length === MOST_CORNERS) break;
    if (corners.every(([x, z]) => Math.hypot(x - at[0], z - at[1]) > APART)) corners.push(at);
  }
  return corners;
}
