import { growthAt } from "../growth";
import type { ItemKind } from "../items";
import { fern } from "./fern";
import { moss } from "./moss";
import { rock } from "./rock";
import type { Shape } from "./shape";
import { vine } from "./vine";
import { wood } from "./wood";

const makers: Record<ItemKind, (seed: number, growth: number) => Shape> = {
  moss,
  fern,
  vine,
  rock,
  wood,
};

const models = new Map<string, Shape>();

/** Makes a ready-made model known by its name. */
export function addModel(name: string, shape: Shape): void {
  models.set(name, shape);
}

/**
 * The same kind, seed and age always give the same shape. An item with a model
 * has that shape instead, unless the model could not be loaded.
 */
export function itemShape(
  kind: ItemKind,
  seed: number,
  ageMs: number,
  model: string | null = null,
): Shape {
  return (model !== null && models.get(model)) || makers[kind](seed, growthAt(ageMs));
}
