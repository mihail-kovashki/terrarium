import { landscapeOf } from "../landscape";
import type { ItemsView } from "../render/items";
import { loadModels } from "../render/shape";
import { MATURE_MS } from "../sim/growth";
import { isPlant, nextItem, placeItem, placementOf } from "../sim/items";
import type { JarState } from "../sim/state";
import { FRONT } from "../sim/terrain";
import { offers } from "./offers";

/** How far the plants in a landscape's picture have grown, as part of the way to full size. */
export const PICTURED = 0.75;

/** What stands in the landscape's picture, and the models that takes. Places are as seen from the front. */
export function pictured(landscape: string) {
  const { first, more } = offers(landscape);
  const all = [...first, ...more];
  const things = landscapeOf(landscape).sample.map(([name, x, z, scale = 1, turn]) => {
    const family = all.find((offer) => offer.models.includes(name));
    const offer = family ? { ...family, models: [name] } : all.find((one) => one.name === name);
    if (!offer) throw new Error(`${name} is unknown`);
    return { offer, x, z, scale, turn };
  });
  return { things, load: () => loadModels(things.flatMap(({ offer }) => offer.models)) };
}

/** Puts in the jar what stands in its landscape's picture, once the models are there. Gives back the new ids. */
export function plantAsPictured(
  state: JarState,
  view: ItemsView,
  { things }: ReturnType<typeof pictured>,
  grown = PICTURED,
): number[] {
  const [cos, sin] = [Math.cos(FRONT), Math.sin(FRONT)];
  return things.map(({ offer, x, z, scale, turn }) => {
    const place = { x: x * cos + z * sin, z: z * cos - x * sin, scale };
    const item = nextItem(state, offer.kind, { ...place, ...(turn !== undefined && { turn: turn + FRONT }) }, offer.models);
    if (isPlant(item.kind)) item.age = MATURE_MS * grown;
    // As if put down by hand, so that nothing perches where the game would let it slide off.
    Object.assign(item, view.placeInHand(item, placementOf(item)));
    placeItem(state, item);
    view.sync(state);
    view.step(state.soil, 0);
    return item.id;
  });
}
