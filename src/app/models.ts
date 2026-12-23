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

export const allModels = (): readonly string[] => FAMILIES.flatMap(modelsOf);
