import families from "../sim/models.json";
import type { ItemKind } from "../sim/items";

/** One look in a few shapes. The list is written by assets-src/build.py. */
export interface Family {
  kind: string;
  look: string;
  /** What players see it called. */
  label: string;
  shapes: readonly string[];
}

export const FAMILIES: readonly Family[] = families;

/** Every shape of a look, each named after its kind, look and shape, such as "rock-river-tall". */
export function modelsOf(kind: ItemKind, look: string | undefined): readonly string[] {
  const family = FAMILIES.find((family) => family.kind === kind && family.look === look);
  return family?.shapes.map((shape) => `${kind}-${look}-${shape}`) ?? [];
}

export const allModels = (): readonly string[] =>
  FAMILIES.flatMap(({ kind, look, shapes }) => shapes.map((shape) => `${kind}-${look}-${shape}`));
