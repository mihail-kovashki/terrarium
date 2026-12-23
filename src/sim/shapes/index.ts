import type { ItemKind } from "../items";
import { rock } from "./rock";
import type { Shape } from "./shape";
import { wood } from "./wood";

const makers: Record<ItemKind, (seed: number) => Shape> = { rock, wood };

/** The same kind and seed always give the same shape. */
export function itemShape(kind: ItemKind, seed: number): Shape {
  return makers[kind](seed);
}
