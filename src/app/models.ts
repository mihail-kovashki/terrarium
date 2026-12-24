import families from "../sim/models.json";

/** Models that belong together: one look in a few shapes. */
export interface Family {
  kind: string;
  look: string;
  /** Its name for the player. */
  label: string;
  shapes: readonly string[];
}

/** The models there are, as listed by assets-src/build.py. Each file is named after its kind, look and shape, such as "rock-river-tall". */
export const FAMILIES: readonly Family[] = families;

/** Every model of a family. */
export const modelsOf = ({ kind, look, shapes }: Family): readonly string[] =>
  shapes.map((shape) => `${kind}-${look}-${shape}`);

/** Every shape of the family that a model belongs to, with a name for the player. Empty for what is made in code. */
export function shapesLike(model: string | null | undefined): readonly { model: string; label: string }[] {
  const family = model ? FAMILIES.find((one) => modelsOf(one).includes(model)) : undefined;
  if (!family) return [];
  const models = modelsOf(family);
  // Some only differ a little and are called a, b and c, which says nothing to anybody.
  return family.shapes.map((shape, i) => ({
    model: models[i]!,
    label: shape.length === 1 ? String(i + 1) : shape[0]!.toUpperCase() + shape.slice(1),
  }));
}

export const allModels = (): readonly string[] => FAMILIES.flatMap(modelsOf);
