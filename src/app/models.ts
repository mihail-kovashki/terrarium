import type { ItemKind } from "../sim/items";
import { SAVE_KEY } from "./storage";

const LOOKS = ["river", "craggy", "layered"];
const SHAPES = ["round", "tall", "flat"];
const named = (looks: readonly string[]) =>
  looks.flatMap((look) => SHAPES.map((shape) => `rock-${look}-${shape}`));

/**
 * New rocks come from Blender only when the address asks for it, with
 * ?rock=river, craggy, layered or all, until the types of terrarium decide
 * which look goes where.
 */
const wanted = globalThis.location
  ? new URLSearchParams(location.search).get("rock")
  : null;
const offered = named(LOOKS.filter((look) => wanted === look || wanted === "all"));

export const modelsOnOffer = (kind: ItemKind): readonly string[] => (kind === "rock" ? offered : []);

/** The models that this visit needs: those on offer, and all of them when the jar already holds some. */
export function modelsNeeded(): readonly string[] {
  let saved = "";
  try {
    saved = localStorage.getItem(SAVE_KEY) ?? "";
  } catch {
    // Without storage there is no jar to open.
  }
  return saved.includes('"model":"') ? named(LOOKS) : offered;
}
