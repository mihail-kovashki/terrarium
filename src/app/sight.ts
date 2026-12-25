import { Vector3 } from "three";
import type { ItemsView } from "../render/items";
import { groundHeight } from "../sim/ground";
import { looksAge } from "../sim/growth";
import type { Item } from "../sim/items";
import { itemShape } from "../sim/shapes";

/** How much room something takes, for finding out what can be seen from where. */
export interface Extent {
  item: Item;
  foot: number;
  tall: number;
  wide: number;
}

/** Where something is, how high and how wide it is today. While the days pass, it is still drawn as it was. */
export function extentOf(items: ItemsView, item: Item): Extent {
  const foot = groundHeight(items.lying.tops, item.x, item.z) + item.lift;
  const { positions } = itemShape(item.kind, item.seed, looksAge(item), item.model);
  let [tall, far] = [0, 0];
  for (let i = 0; i < positions.length; i += 3) {
    tall = Math.max(tall, positions[i + 1]!);
    far = Math.max(far, Math.hypot(positions[i]!, positions[i + 2]!));
  }
  return { item, foot, tall: tall * item.scale, wide: Math.min(far * 2 * item.scale, 1) };
}

/** The same for everything in the jar as it is drawn just now, however it leans or floats. */
export function extentsNow(items: ItemsView): Extent[] {
  return items.drawn.flatMap((item) => {
    const [top, size] = [items.topOf(item.id, new Vector3()), items.extentOf(item.id)];
    return top && size ? { item, foot: top.y - size.y, tall: size.y, wide: Math.min(Math.max(size.x, size.z), 1) } : [];
  });
}

/**
 * Which part of something of this size is hidden behind the others when it is
 * seen from there, from 0 to 1. What stands at the edge of a plant can be seen
 * from its own side, so the plant only hides what lies behind it.
 */
export function hiddenFrom(at: { x: number; y: number; z: number }, size: number, others: readonly Extent[], { polar, azimuth, distance }: { polar: number; azimuth: number; distance: number }): number {
  const [up, out] = [Math.cos(polar), Math.sin(polar)];
  let hidden = 0;
  for (const side of [-0.35, 0, 0.35]) {
    const [x, z] = [at.x + Math.cos(azimuth) * side * size, at.z - Math.sin(azimuth) * side * size];
    const near = others.map(({ item, foot, tall, wide }) => ({ item, top: foot + tall * 0.85, radius: Math.min(wide * 0.35, Math.hypot(x - item.x, z - item.z) * 0.98) }));
    for (let way = 0.06; way < distance; way += 0.08) {
      const [px, py, pz] = [x + Math.sin(azimuth) * out * way, at.y + up * way, z + Math.cos(azimuth) * out * way];
      // Leaves are thinner towards the edge and the top.
      if (!near.some(({ item, top, radius }) => py < top && Math.hypot(px - item.x, pz - item.z) < radius)) continue;
      hidden += 1 / 3;
      break;
    }
  }
  return hidden;
}
