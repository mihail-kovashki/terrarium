import { SPECIES } from "../sim/species";
import type { Item } from "../sim/items";
import type { Changes } from "../sim/whatChanged";
import { isPlural, isUncounted, labelOf, pluralOf } from "./findWords";
import { FAMILIES, modelsOf } from "./models";

const COUNT = ["no", "a", "two", "three", "four", "five", "six"];
/** More kinds than this make a list, and not a sentence. */
const MOST_NAMED = 3;

/** What to call one thing, or several of a sort. */
function called(item: Item, many: number): string {
  if (item.kind === "rock") return many === 1 ? "a stone" : `${COUNT[many] ?? many} stones`;
  if (item.kind === "wood") return many === 1 ? "a piece of wood" : `${COUNT[many] ?? many} pieces of wood`;
  const plant = SPECIES.has(item.kind);
  const label = plant ? labelOf(item.kind) : (FAMILIES.find((family) => item.model !== null && modelsOf(family).includes(item.model))?.label ?? "ornament").toLowerCase();
  if (plant ? isUncounted(item.kind) || isPlural(item.kind) : /[^su]s$|coral$|behind$/.test(label)) return `some ${label}`;
  if (many === 1) return `${/^[aeiou]/.test(label) ? "an" : "a"} ${label}`;
  return `${COUNT[many] ?? many} ${plant ? pluralOf(item.kind) : `${label}${/(s|sh|ch|x)$/.test(label) ? "es" : "s"}`.replace(/mouses$/, "mice")}`;
}

const listed = (parts: readonly string[]): string => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

function things(items: readonly Item[]): string {
  const sorts = new Map<string, Item[]>();
  for (const item of items) {
    const sort = SPECIES.has(item.kind) || item.kind === "rock" || item.kind === "wood" ? item.kind : (item.model ?? "").replace(/-[^-]*$/, "");
    sorts.set(sort, [...(sorts.get(sort) ?? []), item]);
  }
  const all = [...sorts.values()];
  // One more would take as many words as saying how many there are.
  const named = all.length <= MOST_NAMED ? all : all.slice(0, MOST_NAMED - 1);
  const rest = all.slice(named.length).reduce((sum, some) => sum + some.length, 0);
  return listed([...named.map((some) => called(some[0]!, some.length)), ...(rest > 0 ? [rest === 1 ? "one more thing" : `${COUNT[rest] ?? rest} more things`] : [])]);
}

const some = (items: readonly Item[]) => (items.length <= 2 ? things(items) : `${COUNT[items.length] ?? items.length} things`);

/** Says in one sentence what somebody did to a jar. Without a name it doesn't say who. */
export function sayChanges({ added, gone, moved, cut, ground, path, water, landscape }: Changes, name: string): string {
  const did = [
    ...(added.length > 0 ? [`added ${things(added)}`] : []),
    ...(gone.length > 0 ? [`took out ${some(gone)}`] : []),
    ...(moved.length > 0 ? [`moved ${moved.length === 1 ? "one thing" : `${COUNT[moved.length] ?? moved.length} things`}`] : []),
    ...(cut ? ["cut something into shape"] : []),
    ...(path ? ["trod a path"] : []),
    ...(ground ? ["worked on the ground"] : []),
    ...(water ? ["changed the water"] : []),
    ...(landscape ? ["took it to another landscape"] : []),
  ];
  const who = name || "Somebody";
  if (did.length === 0) return `${who} left everything as it was.`;
  // With lists inside of lists, commas alone would not keep them apart.
  const last = did.length > 1 ? `, and ${did.at(-1)}` : "";
  return `${who} ${did.length > 1 ? did.slice(0, -1).join(", ") : did[0]}${last}.`;
}
