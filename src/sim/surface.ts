import { coverOf } from "./cushions";
import { emptyLift, fineAt, footing, groundHeight, layOut, raise, rooted, type Ground, type Layout, type Thing } from "./ground";
import { looksAge } from "./growth";
import { isPlant, type Item } from "./items";
import { itemShape } from "./shapes";
import { fitPlant } from "./shapes/fit";
import type { Shape } from "./shapes/shape";
import { soilHeight, type Soil } from "./soil";
import { SPECIES } from "./species";
import { fromCore } from "./vessel";
import { reachWater } from "./water";

/** What a small creature walks on: soil, rocks, wood and the cushions that cover them. */
export interface Surface extends Ground {
  /** Where cushions are, on the same grid as `lift`. */
  cushions?: Uint8Array;
}

/** The ground a plant is shaped to. Moss and vines follow every slope, ferns lean up it, and the others stand on their foot. */
export const groundOf = (item: Item, ground: Ground): Ground => {
  const { clings, foot = 0 } = SPECIES.get(item.kind) ?? {};
  return clings === "rooted" ? rooted(ground, item, foot) : clings ? ground : footing(ground, item);
};

/** A plant with floating leaves, drawn for where the water really stands. Any other is left as it is. */
export function onWater(shape: Shape, item: Item, under: Ground, water: number | undefined): Shape {
  const floats = SPECIES.get(item.kind)?.floats;
  if (floats === undefined || water === undefined) return shape;
  return reachWater(shape, floats, (water - groundHeight(under, item.x, item.z)) / item.scale);
}

export const isCover = (item: Item): boolean => SPECIES.get(item.kind)?.group === "ground cover";

/** Whether it lies in cushions that others can stand on. */
export const isMoss = (item: Item): boolean => item.kind === "moss";

/** The same layout, with the moss that lies on it. */
export const withMoss = (layout: Layout, mosses: () => readonly Thing[]): Layout => ({
  ...layout,
  ground: { ...layout.ground, moss: coverOf(layout.ground, mosses) },
});

/** How the stiff things in a jar lie, and the moss on them. */
export const layOutItems = (soil: Soil, items: readonly Item[], water?: number): Layout =>
  withMoss(
    layOut(
      soil,
      items
        .filter(({ kind }) => !isPlant(kind))
        .map((item) => ({ item, shape: itemShape(item.kind, item.seed, 0, item.model) })),
      water,
    ),
    () => items.filter(isMoss).map((item) => ({ item, shape: itemShape(item.kind, item.seed, looksAge(item)) })),
  );

/** Blades of moss stand up this far above the cushion itself, and carry whatever walks over them. */
const SPRINGY = 0.016;

/** Raises a grid to the tops of these plants, as they stand in the jar. */
function* raisePlants(lift: Float32Array, ground: Ground, plants: readonly Item[]): Generator<void> {
  for (const item of plants) {
    const shape = itemShape(item.kind, item.seed, looksAge(item));
    const own = groundOf(item, ground);
    const { positions } = fitPlant(shape, item, own);
    const foot = groundHeight(own, item.x, item.z) + item.lift;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i]! += item.x;
      positions[i + 1]! += foot;
      positions[i + 2]! += item.z;
    }
    raise(lift, ground.soil, positions, shape.indices);
    yield;
  }
}

/** Does something that stops along the way all at once. */
export function finish<T>(work: Generator<void, T>): T {
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}

export const surfaceOf = (layout: Layout, items: readonly Item[]): Surface => finish(layingSurface(layout, items));

/** The same, stopping after every plant so that it can be spread over several frames. */
export function* layingSurface({ ground, tops }: Layout, items: readonly Item[]): Generator<void, Surface> {
  const covers = items.filter(isCover);
  if (covers.length === 0) return tops;
  const bare = tops.lift ?? emptyLift(tops.soil.vessel);
  const lift = bare.slice();
  yield* raisePlants(lift, ground, covers);
  const cushions = Uint8Array.from(lift, (height, i) => (height > bare[i]! + 0.004 ? 1 : 0));
  cushions.forEach((cushion, i) => (lift[i]! += cushion * SPRINGY));
  return { soil: tops.soil, lift, cushions };
}

export type Openness = (x: number, z: number, towards?: number) => number;

/**
 * How well a walker can be seen at each point of the same grid, from 0 to 1:
 * nothing if leaves hang over it, and less for every side on which something
 * taller stands close by. With `towards`, only that side counts, as an angle
 * from x to z.
 */
export function* findingOpenness(
  { ground }: Layout,
  surface: Surface,
  items: readonly Item[],
): Generator<void, Openness> {
  const { vessel } = surface.soil;
  const walked = surface.lift ?? emptyLift(vessel);
  const crown = walked.slice();
  yield* raisePlants(crown, ground, items.filter((item) => isPlant(item.kind) && !isCover(item)));
  const at = (x: number, z: number) => fineAt(vessel, x, z);
  return (x, z, towards) => {
    const here = at(x, z);
    if (crown[here]! > walked[here]! + 0.03) return 0;
    const height = groundHeight(surface, x, z) + 0.03;
    const isClear = (angle: number) =>
      [0.08, 0.16, 0.26, 0.38].every((far) => {
        const [px, pz] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
        if (fromCore(vessel, px, pz) > vessel.innerRadius) return true;
        // The player looks down at about this slope.
        return crown[at(px, pz)]! + soilHeight(surface.soil, px, pz) < height + far * 0.45;
      });
    if (towards !== undefined) return isClear(towards) ? 1 : 0;
    let open = 0;
    for (let i = 0; i < 8; i++) if (isClear((i / 8) * Math.PI * 2)) open += 1 / 8;
    return open;
  };
}
