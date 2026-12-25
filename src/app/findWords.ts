import type { Find, FindName } from "../sim/finds";
import type { Change, Grown } from "../sim/grown";
import type { Item, ItemKind } from "../sim/items";
import type { SeasonName } from "../sim/season";
import { inReef } from "../sim/shapes/clam";
import { formOf } from "../sim/shapes/bud";
import { SPECIES } from "../sim/species";
import { keptPerJar } from "./kept";

/** Names that read oddly in the middle of a sentence. */
const CALLED: Partial<Record<ItemKind, string>> = { cherry: "cherry tree", grass: "grass", flytrap: "Venus flytrap", maple: "Japanese maple" };
/** Of these there is more or less, and never one or two. */
const UNCOUNTED: ReadonlySet<ItemKind> = new Set([
  "bamboo", "clover", "coral", "brain-coral", "dry-grass", "edelweiss", "feather-grass", "grass", "heather", "kelp", "lavender", "lichen", "moss", "papyrus", "rice", "thrift", "water-grass", "wheat",
]);
export const isUncounted = (kind: ItemKind): boolean => UNCOUNTED.has(kind);
/** What lies among these lies in them. */
const LOW: ReadonlySet<ItemKind> = new Set(["baby-tears", "clover", "dry-grass", "feather-grass", "grass", "heather", "lichen", "moss"]);

export const labelOf = (kind: ItemKind): string => CALLED[kind] ?? (SPECIES.get(kind)?.label ?? "plant").toLowerCase();
/** A label such as "Daisies" already speaks of several. */
export const isPlural = (kind: ItemKind): boolean => !UNCOUNTED.has(kind) && /[^su]s$/.test(labelOf(kind)) && kind !== "cypress";

export const didOf = (kind: ItemKind): string => (isPlural(kind) ? "themselves" : "itself");

/** Several of a kind that has a name for one. */
export function pluralOf(kind: ItemKind): string {
  const label = labelOf(kind);
  if (UNCOUNTED.has(kind) || isPlural(kind)) return label;
  if (label.endsWith("cactus")) return label.replace(/us$/, "i");
  if (/[^aeiou]y$/.test(label)) return label.replace(/y$/, "ies");
  return label + (/(s|sh|ch|x)$/.test(label) ? "es" : "s");
}

/** One or several of a kind, as in a list: "moss", "a fern", "poppies". */
export function someOf(kind: ItemKind, many: number): string {
  const label = labelOf(kind);
  if (many > 1 || UNCOUNTED.has(kind) || isPlural(kind)) return pluralOf(kind);
  return `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;
}

/** Says what something is called in the middle of a sentence. */
export function nameOf(item: Item, items: readonly Item[]): string {
  const { kind } = item;
  if (kind === "rock") return "a stone";
  if (kind === "wood") return "the wood";
  if (!SPECIES.has(kind)) return "it";
  // "One of the ferns" would sound like counting.
  if (UNCOUNTED.has(kind) || items.filter((other) => other.kind === kind).length < 2) return `the ${labelOf(kind)}`;
  return isPlural(kind) ? `some ${labelOf(kind)}` : someOf(kind, 1);
}

/** A part of a sentence: who, and what they did. */
type Words = [who: string, did: string];

function besideOf(item: Item | undefined, items: readonly Item[]): string {
  if (!item) return "";
  if (LOW.has(item.kind)) return ` in the ${labelOf(item.kind)}`;
  return SPECIES.has(item.kind) || item.kind === "rock" || item.kind === "wood" ? ` beside ${nameOf(item, items)}` : "";
}

/** `named` is the item that the sentence has just spoken of. */
export function wordsFor({ what, by, plant }: Find, items: readonly Item[], named?: number): Words {
  const item = items.find(({ id }) => id === by);
  const beside = item && by === named ? " beside it" : besideOf(item, items);
  switch (what) {
    case "mushrooms":
      return ["mushrooms", `came up${beside}`];
    case "shoot":
      return ["a new shoot", `came up${beside}`];
    case "flower":
      return [plant ? pluralOf(plant) : "flowers", `came up${beside}`];
    case "bloom":
      return [item ? nameOf(item, items) : "a cactus", "came into flower"];
    case "leaves":
      return [item ? nameOf(item, items) : "a tree", `dropped a few ${item?.kind === "cherry" || item?.kind === "apple" ? "petals" : "leaves"}`];
    case "acorn":
      return ["an acorn", `turned up${beside}`];
    case "snail":
      return ["a snail", `left its shell${beside}`];
    case "shell":
      return ["a shell", `turned up${beside}`];
    case "cone":
      return ["a pine cone", `fell${beside}`];
    case "feather":
      return ["a bird", `left a feather${beside}`];
    case "chrysalis":
      return ["a butterfly", `came out of its chrysalis${beside}`];
    case "clam":
      return ["a shell", `opened${beside}`];
    // Nobody speaks of it. It is there to be come upon.
    case "boat":
    case "bed":
      return ["a small boat", `stands there${beside}`];
  }
}

/** What a bud stood beside. The player saw it there, so there is only this one. */
function whereOf(item: Item | undefined): string {
  if (!item) return "";
  if (item.kind === "rock") return " beside the stone";
  if (item.kind === "wood") return " beside the wood";
  return SPECIES.has(item.kind) ? ` ${LOW.has(item.kind) ? "in" : "beside"} the ${labelOf(item.kind)}` : "";
}

/** What became of something that was about to happen when the player left. */
export function openedWords({ what, by, plant, seed }: Find, items: readonly Item[]): string {
  const item = items.find(({ id }) => id === by);
  const where = whereOf(item);
  if (what === "mushrooms") return `the ${plant ? pluralOf(plant) : what}${where} have come right up`;
  if (what === "bloom") return `the bud on the ${labelOf(item?.kind ?? "cactus")} has opened`;
  if (what === "flower") return `the bud${where} has opened into ${plant ? pluralOf(plant) : "flowers"}`;
  if (what === "clam") return inReef(item?.kind) ? (seed % 2 ? `the clam${where} has opened its bright lips` : `the clam${where} has opened wide`) : `the mussel${where} has opened`;
  if (what === "chrysalis") return `the chrysalis${where} has opened, and a butterfly is drying its wings`;
  switch (formOf(plant)) {
    case "rolled":
      return `the rolled-up frond${where} has opened`;
    case "knob":
      return `the little knob${where} is a young ${labelOf(plant!)} now`;
    case "caps":
      return `the ${pluralOf(plant!)}${where} have come right up`;
    case "folded":
      return `the shoot${where} has opened its leaves`;
  }
}

/** What is worth telling first. */
const TOLD: readonly FindName[] = ["chrysalis", "bloom", "clam", "mushrooms", "flower", "shoot", "feather", "shell", "snail", "cone", "leaves", "acorn"];
/** In the order in which they are told and shown. */
export const asTold = (finds: readonly Find[]): Find[] => [...finds].sort((a, b) => TOLD.indexOf(a.what) - TOLD.indexOf(b.what));

const COUNT = ["", "", "two ", "three ", "four "];
export const some = (many: number, what: string): string => (many === 1 ? `a new ${what}` : `${COUNT[many] ?? "many "}new ${what}s`);

function wordsOf({ id, did, many = 1 }: Change, items: readonly Item[]): Words {
  const item = items.find((one) => one.id === id)!;
  const who = nameOf(item, items);
  switch (did) {
    case "flowered":
      return [who, "came into flower"];
    case "unrolled":
      return [who, `unrolled ${some(many, "frond")}`];
    case "seeded":
      return [who, `seeded ${didOf(item.kind)}`];
    case "cushioned":
      return [who, `started ${some(many, "cushion")}`];
    case "taller":
      return [who, "grew taller"];
    case "fuller":
      return [who, "filled out"];
  }
}

/** Petals are dry in winter, so nobody would see that a flower opened, and nothing sprouts in the snow. */
export const fitsSeason = ({ did }: Change, season: SeasonName): boolean => (did !== "flowered" && did !== "seeded") || season !== "winter";

/** Mushrooms belong to a fairy ring, so that one more is no news there. */
export const isNews = ({ what }: Pick<Find, "what">, landscape: string): boolean => what !== "mushrooms" || landscape !== "fairy-ring";

/** So many of the latest pieces of news are remembered, so that a visit every few days does not hear the same each time. */
export const REMEMBERS = 4;
/** Under water there is little to tell besides clams, and each looks different, so of them only so many. */
const REMEMBERS_CLAMS = 2;

/** Whether this was among the latest pieces of news, given with the latest first. */
export const isStale = (news: string, latest: readonly unknown[]): boolean => latest.slice(0, news.startsWith("clam ") ? REMEMBERS_CLAMS : REMEMBERS).includes(news);

/** What the last lines spoke of, for each jar. */
export const said = keptPerJar("terrarium.said");

/** Knows a piece of news again, so that the same is not told again soon. */
export const newsOf = (kind: ItemKind, { did }: Change): string => `${kind} ${did}`;
export function findNewsOf({ what, plant, by }: Find, items: readonly Item[]): string {
  if ((what === "flower" || what === "shoot") && plant) return `${what} ${plant}`;
  // Under water there is little else, so the same thing beside something else is news as well.
  if (what === "clam" || what === "shell") return `${what} ${items.find(({ id }) => id === by)?.kind ?? ""}`;
  return what;
}

/**
 * A quiet word about what happened, or nothing. The player's own plants come
 * first. Of what came by itself it names one thing at most, and leaves the rest
 * to be come upon.
 */
export function sayNews({ change, everything }: Grown, find: Find | undefined, items: readonly Item[], away: boolean): string | undefined {
  const [first, second] = [...(change ? [wordsOf(change, items)] : []), ...(find ? [wordsFor(find, items, change?.id)] : [])];
  const start = away ? "While you were away" : "Meanwhile";
  const [who, did] = first ?? [];
  const news = first && `${who} ${did}${second ? ` and ${second[0] === who ? "" : `${second[0]} `}${second[1]}` : ""}.`;
  if (!everything) return news && `${start}, ${news}`;
  return `${away ? "Everything grew while you were away" : "Everything has grown meanwhile"}.${news ? ` ${news[0]!.toUpperCase()}${news.slice(1)}` : ""}`;
}
