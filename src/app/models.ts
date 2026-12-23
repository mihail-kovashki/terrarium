import type { ItemKind } from "../sim/items";
import { SAVE_KEY } from "./storage";

/** The models there are, each named after its kind, look and shape, such as "rock-river-tall". */
const MODELS: Partial<Record<ItemKind, { looks: readonly string[]; shapes: readonly string[] }>> = {
  rock: { looks: ["river", "craggy", "layered"], shapes: ["round", "tall", "flat"] },
};

const KINDS = Object.keys(MODELS) as ItemKind[];

/** Every shape of a look. Things made in code have no look and no models. */
export function modelsOf(kind: ItemKind, look: string | undefined): readonly string[] {
  const made = MODELS[kind];
  if (!made || look === undefined || !made.looks.includes(look)) return [];
  return made.shapes.map((shape) => `${kind}-${look}-${shape}`);
}

export const allModels = (): readonly string[] =>
  KINDS.flatMap((kind) => MODELS[kind]!.looks.flatMap((look) => modelsOf(kind, look)));

/** The models that things in the saved jar are drawn with. */
export function modelsSaved(): readonly string[] {
  let saved = "";
  try {
    saved = localStorage.getItem(SAVE_KEY) ?? "";
  } catch {
    // Without storage there is no jar to open.
  }
  return allModels().filter((name) => saved.includes(`"model":"${name}"`));
}
