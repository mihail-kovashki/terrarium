import { groundHeight, layOut, LIFT_SIZE, raise, type Ground, type Layout } from "./ground";
import { looksAge } from "./growth";
import { isPlant, type Item } from "./items";
import { itemShape } from "./shapes";
import { fitPlant } from "./shapes/fit";
import type { Soil } from "./soil";
import { SPECIES } from "./species";

/** What a small creature walks on: soil, rocks, wood and the cushions that cover them. */
export interface Surface extends Ground {
  /** Where cushions are, on the same grid as `lift`. */
  cushions?: Uint8Array;
}

export const isCover = (item: Item): boolean => SPECIES.get(item.kind)?.group === "ground cover";

/** How the stiff things in a jar lie. */
export const layOutItems = (soil: Soil, items: readonly Item[]): Layout =>
  layOut(
    soil,
    items
      .filter(({ kind }) => !isPlant(kind))
      .map((item) => ({ item, shape: itemShape(item.kind, item.seed, 0, item.model) })),
  );

export function surfaceOf({ ground, tops }: Layout, items: readonly Item[]): Surface {
  const covers = items.filter(isCover);
  if (covers.length === 0) return tops;
  const bare = tops.lift ?? new Float32Array(LIFT_SIZE ** 2);
  const lift = bare.slice();
  for (const item of covers) {
    const shape = itemShape(item.kind, item.seed, looksAge(item));
    const { positions } = fitPlant(shape, item, ground);
    const foot = groundHeight(ground, item.x, item.z);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i]! += item.x;
      positions[i + 1]! += foot;
      positions[i + 2]! += item.z;
    }
    raise(lift, tops.soil, positions, shape.indices);
  }
  return { soil: tops.soil, lift, cushions: Uint8Array.from(lift, (height, i) => (height > bare[i]! + 0.004 ? 1 : 0)) };
}
