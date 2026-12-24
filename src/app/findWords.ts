import type { Find, FindName } from "../sim/finds";
import type { Item } from "../sim/items";
import { SPECIES } from "../sim/species";

/** Says what something is called in the middle of a sentence. */
function nameOf(item: Item | undefined): string | undefined {
  if (item?.kind === "rock") return "a stone";
  if (item?.kind === "wood") return "the wood";
  const label = item && SPECIES.get(item.kind)?.label;
  return label && `the ${label.toLowerCase()}`;
}

function wordsFor({ what, by, plant }: Find, items: readonly Item[]): string {
  const item = items.find(({ id }) => id === by);
  const name = nameOf(item);
  const beside = name ? ` beside ${name}` : "";
  switch (what) {
    case "mushrooms":
      return `mushrooms came up${beside}`;
    case "shoot":
      return `a new shoot came up${beside}`;
    case "flower":
      return `${(SPECIES.get(plant!)?.label ?? "flowers").toLowerCase()} came up${beside}`;
    case "bloom":
      return `${name ?? "a cactus"} came into flower`;
    case "leaves":
      return `${name ?? "a tree"} dropped a few ${item?.kind === "cherry" || item?.kind === "apple" ? "petals" : "leaves"}`;
    case "acorn":
      return `an acorn turned up${beside}`;
    case "snail":
      return `a snail left its shell${beside}`;
  }
}

/** What is worth telling first. */
const TOLD: readonly FindName[] = ["bloom", "mushrooms", "flower", "shoot", "snail", "leaves", "acorn"];
/** In the order in which they are told and shown. */
export const asTold = (finds: readonly Find[]): Find[] => [...finds].sort((a, b) => TOLD.indexOf(a.what) - TOLD.indexOf(b.what));

/** A quiet word about what came. Of many, it names one and leaves the rest to be found. */
export function sayFinds(finds: readonly Find[], items: readonly Item[], away: boolean): string {
  const [first, second] = finds.map((find) => wordsFor(find, items));
  const start = away ? "While you were away," : "Meanwhile,";
  if (!second) return `${start} ${first}.`;
  return finds.length === 2 ? `${start} ${first} and ${second}.` : `${start} ${first}. There is more to find.`;
}
