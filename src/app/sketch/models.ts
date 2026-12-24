import { looksAge } from "../../sim/growth";
import { isPlant, type Item } from "../../sim/items";
import { SPECIES } from "../../sim/species";
import { FAMILIES, modelsOf } from "../models";

/** What is written on a page. */
export interface Told {
  title: string;
  /** Such as its age. */
  note: string;
  /** Something true about it. */
  line: string;
}

const familyOf = ({ kind, model }: Item) => (kind === "ornament" ? FAMILIES.find((family) => modelsOf(family).includes(model ?? "")) : undefined);

const SOMEBODY: ReadonlySet<string> = new Set(["frog", "hedgehog", "mouse", "tortoise"]);
const isSomebody = (item: Item) => SOMEBODY.has(familyOf(item)?.look ?? "");

export const labelOf = (item: Item): string => (SPECIES.get(item.kind)?.label ?? familyOf(item)?.label ?? "").toLowerCase();

/** What is worth a drawing of its own: the most grown plant of a few kinds that look different, and one figure or house if there is any. */
export function chooseModels(items: readonly Item[], most = 3): Item[] {
  const best = new Map<string, Item>();
  for (const item of items) {
    if (!isPlant(item.kind)) continue;
    const other = best.get(item.kind);
    if (!other || looksAge(item) * item.scale > looksAge(other) * other.scale) best.set(item.kind, item);
  }
  const figures = new Map<string, Item>();
  for (const item of items) {
    const family = familyOf(item);
    // A stepping stone is no more than a stone.
    if (family && family.look !== "step" && !figures.has(family.look)) figures.set(family.look, item);
  }
  // Whoever lives there comes before their house.
  const folk = [...figures.values()].sort((a, b) => Number(isSomebody(b)) - Number(isSomebody(a)));
  // Moss alone is only a green patch.
  const worth = (item: Item) => (SPECIES.get(item.kind)!.clings === true ? 0 : 1);
  const plants = [...best.values()].sort((a, b) => worth(b) - worth(a) || a.id - b.id);
  const chosen: Item[] = [];
  const groups = new Set<string>();
  for (const fresh of [true, false]) {
    for (const item of plants) {
      if (chosen.length >= most - Math.min(figures.size, 1) || chosen.includes(item)) continue;
      const { group } = SPECIES.get(item.kind)!;
      if (fresh && groups.has(group)) continue;
      groups.add(group);
      chosen.push(item);
    }
  }
  return [...chosen, ...folk.slice(0, most - chosen.length)];
}
