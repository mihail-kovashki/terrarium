import type { Find } from "../sim/finds";
import type { Item } from "../sim/items";
import type { Tiding } from "../sim/tidings";
import { didOf, nameOf, some, wordsFor } from "./findWords";
import { FAMILIES, modelsOf } from "./models";

/** What something the player put there is called beside a plant of theirs. */
function thingOf(id: number | undefined, items: readonly Item[]): string {
  const item = items.find((one) => one.id === id);
  if (!item) return "it";
  if (item.kind === "rock") return items.filter(({ kind }) => kind === "rock").length > 1 ? "a stone" : "the stone";
  if (item.kind !== "ornament") return nameOf(item, items);
  const family = FAMILIES.find((one) => modelsOf(one).includes(item.model ?? ""));
  return family ? `the ${family.label.toLowerCase()}` : "it";
}

const [MORNING, NIGHT] = [5, 22];
const isSame = (one: Date, other: Date) => one.toDateString() === other.toDateString();
function daysBefore(date: Date, days: number): Date {
  const then = new Date(date);
  then.setDate(then.getDate() - days);
  return then;
}

/** When something was, as somebody would say it: "Last night", "Yesterday morning", "On Friday evening". What came after midnight still belongs to that night. */
export function whenWords(then: Date, now: Date): string {
  const hour = then.getHours();
  const part = hour < MORNING || hour >= NIGHT ? "night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const day = hour < MORNING ? daysBefore(then, 1) : then;
  const today = now.getHours() < MORNING ? daysBefore(now, 1) : now;
  if (isSame(day, today)) return part === "night" ? "Tonight" : `This ${part}`;
  if (isSame(day, daysBefore(today, 1))) return part === "night" ? "Last night" : `Yesterday ${part}`;
  for (let days = 2; days < 14; days++) {
    if (!isSame(day, daysBefore(today, days))) continue;
    // A day's name alone would mean the last one.
    return days < 7 ? `On ${day.toLocaleDateString("en", { weekday: "long" })} ${part}` : days === 7 ? "A week ago" : "Over a week ago";
  }
  // Nobody remembers the date on which something grew.
  const date = day.getDate();
  return `${date <= 10 ? "In early" : date <= 20 ? "In the middle of" : "In late"} ${day.toLocaleDateString("en", { month: "long" })}`;
}

/** Something that only goes on, or several at once, has no moment of its own. */
const AWAY = "While you were away";

/** How much taller something became, as somebody would say it who has no ruler. */
const tallerBy = (times: number): string => (times >= 3 ? "more than tripled in height" : times >= 2 ? "more than doubled in height" : "shot up");

/** A flower that is ready in the night opens in the morning, or just now. */
function opensOn(ready: Date, now: Date): Date {
  const hour = ready.getHours();
  if (hour >= MORNING && hour < NIGHT) return ready;
  const morning = daysBefore(ready, hour < MORNING ? 0 : -1);
  morning.setHours(MORNING + 1, 0, 0, 0);
  return morning < now ? morning : now;
}

/** What a plant did, without saying when. */
export function whatDid({ id, did, other, many = 1 }: Tiding, items: readonly Item[]): string {
  const item = items.find((one) => one.id === id)!;
  const who = nameOf(item, items);
  return {
    flowered: () => `${who} came into flower`,
    reached: () => `${who} reached ${thingOf(other, items)}`,
    met: () => "two patches of moss grew together",
    outgrew: () => `${who} grew taller than ${thingOf(other, items)}`,
    unrolled: () => `${who} unrolled ${some(many, "frond")}`,
    seeded: () => `${who} seeded ${didOf(item.kind)}`,
    cushioned: () => `${who} raised ${some(many, "cushion")}`,
    taller: () => `${who} ${tallerBy(many)}`,
    // Seen from above, that is about twice as much.
    wider: () => (item.kind === "vine" ? `${who} crept a good way further` : `${who} spread over twice as much ground`),
  }[did]();
}

/** One sentence about what a plant did, and when. */
export function sayTiding(tiding: Tiding, items: readonly Item[], now: Date): string {
  const { did, many = 1, ago } = tiding;
  const then = new Date(now.getTime() - (ago ?? 0));
  const at = ago === undefined || many > 1 ? AWAY : whenWords(did === "flowered" ? opensOn(then, now) : then, now);
  return `${at}, ${whatDid(tiding, items)}.`;
}

const FEASTS: Record<string, string> = { "12-24": "Christmas Eve", "12-25": "Christmas Day", "12-31": "New Year's Eve", "1-1": "New Year's Day" };

/** On which day a jar was planted. */
export function sayPlanted(on: Date, now: Date): string {
  const [day, month] = [on.getDate(), on.getMonth() + 1];
  return `Planted on ${FEASTS[`${month}-${day}`] ?? `${day} ${on.toLocaleDateString("en", { month: "long" })}`}${on.getFullYear() === now.getFullYear() ? "" : ` ${on.getFullYear()}`}.`;
}

export const sentence = (words: string): string => `${words[0]!.toUpperCase()}${words.slice(1)}.`;

/** Said once, when the player lets somebody live in the jar. */
export const sayLives = (item: Item): string => `${callOf(item)} lives here now, and may be somewhere else when you come back.`;

/** Somebody has come to see what is new. */
export const sayLooking = (item: Item, plant: Item, items: readonly Item[]): string => `${callOf(item)} has come to look at ${nameOf(plant, items)} you planted.`;

/** Somebody has a place that they like. */
export function sayOwnPlace(item: Item, by: Item, items: readonly Item[]): string {
  if (item.model?.includes("-mouse-")) return `The mouse has found light to read by, beside ${thingOf(by.id, items)}.`;
  if (item.model?.includes("-hedgehog-")) return `The hedgehog has taken its lantern to ${thingOf(by.id, items)}.`;
  return `${callOf(item)} likes the evening sun beside ${thingOf(by.id, items)}.`;
}

/** What the player would call one of the small figures. */
const callOf = ({ model }: Item): string => `The ${/^ornament-([a-z]+)-/.exec(model ?? "")?.[1] ?? "figure"}`;

/** One sentence about something that came by itself. */
export function sayFind(find: Find, items: readonly Item[], ago: number, now: Date): string {
  return `${whenWords(new Date(now.getTime() - ago), now)}, ${wordsFor(find, items).join(" ")}.`;
}
