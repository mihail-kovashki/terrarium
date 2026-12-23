import type { ItemKind } from "../sim/items";

/** Models that belong together: one look in a few shapes. */
export interface Family {
  kind: ItemKind;
  look: string;
  /** Its name for the player. */
  label: string;
  shapes: readonly string[];
}

const ROCKS = ["round", "tall", "flat"];
const WOOD = ["long", "short"];

/** The models there are. Each file is named after its kind, look and shape, such as "rock-river-tall". */
export const FAMILIES: readonly Family[] = [
  { kind: "rock", look: "river", label: "River stone", shapes: ROCKS },
  { kind: "rock", look: "craggy", label: "Craggy rock", shapes: ROCKS },
  { kind: "rock", look: "layered", label: "Layered rock", shapes: ROCKS },
  { kind: "wood", look: "forest", label: "Mossy log", shapes: WOOD },
  { kind: "wood", look: "driftwood", label: "Driftwood", shapes: WOOD },
  { kind: "wood", look: "root", label: "Weathered root", shapes: WOOD },
];

/** Every model of a family. */
export const modelsOf = ({ kind, look, shapes }: Family): readonly string[] =>
  shapes.map((shape) => `${kind}-${look}-${shape}`);

export const allModels = (): readonly string[] => FAMILIES.flatMap(modelsOf);
