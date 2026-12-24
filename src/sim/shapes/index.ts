import { elderAt, growthAt } from "../growth";
import type { ItemKind, StiffKind } from "../items";
import { SPECIES, swayOf, turningOf } from "../species";
import { rock } from "./rock";
import type { Shape } from "./shape";
import { wood } from "./wood";

/** Stand-ins for stiff things whose model could not be loaded, and for those from before there were models. */
const makers: Record<StiffKind, (seed: number, growth: number) => Shape> = {
  rock,
  wood,
  ornament: rock,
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
  const species = SPECIES.get(kind);
  if (species) {
    const turns = turningOf(species);
    return { ...species.grow(seed, growthAt(ageMs), elderAt(ageMs)), sways: swayOf(species), ...(turns !== "never" && { turns }) };
  }
  return (model !== null && models.get(model)) || makers[kind as StiffKind](seed, growthAt(ageMs));
}
