import type { Find, FindName } from "../sim/finds";
import type { Change } from "../sim/grown";
import type { Item } from "../sim/items";
import { SPECIES } from "../sim/species";

/** Says what something is called in the middle of a sentence. */
function nameOf(item: Item | undefined): string | undefined {
  if (item?.kind === "rock") return "a stone";
  if (item?.kind === "wood") return "the wood";
  const label = item && SPECIES.get(item.kind)?.label;
  return label && `the ${label.toLowerCase()}`;
}

/** `named` is the item that the sentence has just spoken of. */
function wordsFor({ what, by, plant }: Find, items: readonly Item[], named?: number): string {
  const item = items.find(({ id }) => id === by);
  const name = nameOf(item);
  const beside = name ? ` beside ${by === named ? "it" : name}` : "";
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

const COUNT = ["", "a new frond", "two new fronds", "three new fronds", "four new fronds"];

function wordsOf({ id, did, fronds = 0 }: Change, items: readonly Item[]): string {
  const name = nameOf(items.find((item) => item.id === id));
  switch (did) {
    case "flowered":
      return `${name} came into flower`;
    case "unrolled":
      return `${name} unrolled ${COUNT[fronds] ?? "many new fronds"}`;
    case "taller":
      return `${name} grew taller`;
    case "fuller":
      return `${name} filled out`;
  }
}

/**
 * A quiet word about what happened. The player's own plants come first. Of
 * several things that came by themselves it names one, and leaves the rest to be found.
 */
export function sayNews(change: Change | undefined, finds: readonly Find[], items: readonly Item[], away: boolean): string {
  const told = [...(change ? [wordsOf(change, items)] : []), ...finds.map((find) => wordsFor(find, items, change?.id))];
  const start = away ? "While you were away," : "Meanwhile,";
  if (told.length === 2) return `${start} ${told[0]} and ${told[1]}.`;
  return `${start} ${told[0]}.${told.length > 2 ? " There is more to find." : ""}`;
}
