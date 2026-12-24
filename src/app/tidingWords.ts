import type { Find } from "../sim/finds";
import type { Item } from "../sim/items";
import type { Tiding } from "../sim/tidings";
import { didOf, nameOf, some, wordsFor } from "./findWords";
import { FAMILIES, modelsOf } from "./models";

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const numberOf = (many: number): string => NUMBERS[many] ?? String(many);

/** A length as somebody would say it. */
function lengthOf(millimetres: number): string {
  if (millimetres < 10) return `${numberOf(millimetres)} millimetres`;
  const centimetres = Math.round(millimetres / 10);
  return `${numberOf(centimetres)} ${centimetres === 1 ? "centimetre" : "centimetres"}`;
}

/** What something the player put there is called beside a plant of theirs. */
function thingOf(id: number | undefined, items: readonly Item[]): string {
  const item = items.find((one) => one.id === id);
  if (!item) return "it";
  if (item.kind === "rock") return items.filter(({ kind }) => kind === "rock").length > 1 ? "one of the stones" : "the stone";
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
    return days < 7 ? `On ${day.toLocaleDateString("en", { weekday: "long" })} ${part}` : days === 7 ? `A week ago` : `${numberOf(days).replace(/^./, (first) => first.toUpperCase())} days ago`;
  }
  return `On ${day.getDate()} ${day.toLocaleDateString("en", { month: "long" })}`;
}

/** Something that only goes on, or several at once, has no moment of its own. */
const AWAY = "While you were away";

/** A flower that is ready in the night opens in the morning, or just now. */
function opensOn(ready: Date, now: Date): Date {
  const hour = ready.getHours();
  if (hour >= MORNING && hour < NIGHT) return ready;
  const morning = daysBefore(ready, hour < MORNING ? 0 : -1);
  morning.setHours(MORNING + 1, 0, 0, 0);
  return morning < now ? morning : now;
}

/** One sentence about what a plant did. */
export function sayTiding({ id, did, other, many = 1, ago }: Tiding, items: readonly Item[], now: Date): string {
  const item = items.find((one) => one.id === id)!;
  const who = nameOf(item, items);
  const at = ago === undefined || many > 1 ? AWAY : whenWords(did === "flowered" ? opensOn(new Date(now.getTime() - ago), now) : new Date(now.getTime() - ago), now);
  const what = {
    flowered: () => `${who} came into flower`,
    reached: () => `${who} reached ${thingOf(other, items)}`,
    met: () => "two patches of moss grew together",
    outgrew: () => `${who} grew taller than ${thingOf(other, items)}`,
    unrolled: () => `${who} unrolled ${some(many, "frond")}`,
    seeded: () => `${who} seeded ${didOf(item.kind)}`,
    cushioned: () => `${who} started ${some(many, "cushion")}`,
    taller: () => `${who} grew ${lengthOf(many)}`,
    wider: () => (item.kind === "vine" ? `${who} crept ${lengthOf(many)} further` : `${who} spread by ${lengthOf(many)}`),
  }[did]();
  return `${at}, ${what}.`;
}

/** One sentence about something that came by itself. */
export function sayFind(find: Find, items: readonly Item[], ago: number, now: Date): string {
  return `${whenWords(new Date(now.getTime() - ago), now)}, ${wordsFor(find, items).join(" ")}.`;
}
