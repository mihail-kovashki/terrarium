import type { Item } from "./items";

/** Models that float, and how deep they sit in the water. */
const DRAUGHT: ReadonlyMap<string, number> = new Map([
  ["ornament-paperboat-plain", 0.022],
  ["ornament-paperboat-written", 0.022],
]);

/** How high the foot of something floats when water stands at this height, or undefined for what sinks. */
export function floatingFoot({ model, scale }: Pick<Item, "model" | "scale">, water: number | undefined): number | undefined {
  const draught = model === null ? undefined : DRAUGHT.get(model);
  return draught === undefined || water === undefined ? undefined : water - draught * scale;
}
