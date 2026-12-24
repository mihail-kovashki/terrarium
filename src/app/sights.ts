import { Vector3 } from "three";
import type { ItemsView } from "../render/items";
import type { Sight } from "./notice";

/** One of the things in the jar, to be led to: its middle, and from far enough away to see all of it. */
export function sightOf(items: ItemsView, id: number): Sight {
  const size = items.extentOf(id);
  return {
    at: () => {
      const top = items.topOf(id, new Vector3());
      return top?.setY(top.y - items.extentOf(id)!.y / 2);
    },
    from: (at) => ({ azimuth: Math.atan2(at.x, at.z) }),
    distance: 1.2 + 1.7 * Math.max(size?.x ?? 0, size?.y ?? 0, size?.z ?? 0),
  };
}
