import { LANDSCAPE_GROUPS } from "../landscape";
import { FIRST_LANDSCAPE } from "../firstLandscape";
import { inMood, MOODS, OFFERED, START_HERE } from "./moods";
import { offers } from "./offers";

/**
 * Which small pictures travel together. Asking for each of them alone makes a
 * hundred requests when somebody looks through the landscapes, so
 * `npm run build` puts those that show side by side into one file
 * (`scripts/join-pictures.mjs`). Nobody has to keep this up to date: it follows
 * from what landscapes and offers say about themselves.
 */

/** About as many as fit in the window at once, so that nobody loads what they never scroll to. */
const SIDE_BY_SIDE = 12;
/** The part of the chooser that everybody sees. */
export const START = "start";

const slug = (label: string): string => label.toLowerCase().replace(/[^a-z]+/g, "-");
export const moodSheet = (label: string): string => `mood-${slug(label)}`;
export const groupSheet = (label: string): string => `group-${slug(label)}`;

/** What shows in each part of the chooser, in its order. */
const parts = new Map<string, readonly string[]>([
  [START, START_HERE],
  ...MOODS.map((mood) => [moodSheet(mood.label), inMood(mood)] as const),
  ...LANDSCAPE_GROUPS.map((group) => [groupSheet(group), [...OFFERED].filter(([, landscape]) => landscape.group === group).map(([name]) => name)] as const),
]);

/** The file with this landscape's picture, for somebody who looks at it in this part of the chooser. */
export function landscapeSheet(part: string, name: string): string {
  if (START_HERE.includes(name)) return START;
  return `${part}-${Math.floor(others(part).indexOf(name) / SIDE_BY_SIDE) + 1}`;
}
const others = (part: string): string[] => (parts.get(part) ?? []).filter((name) => !START_HERE.includes(name));

/** For the build: every file with the names in it, for each folder of pictures. */
export function sheets(): Record<"landscapes" | "thumbs", Record<string, string[]>> {
  const all = { landscapes: {} as Record<string, string[]>, thumbs: {} as Record<string, string[]> };
  for (const [part, names] of parts) for (const name of names) add(all.landscapes, landscapeSheet(part, name), name);
  const { first, more } = offers(FIRST_LANDSCAPE);
  for (const { name, group } of [...first, ...more]) add(all.thumbs, groupSheet(group), name);
  return all;
}

function add(files: Record<string, string[]>, file: string, name: string): void {
  const names = (files[file] ??= []);
  if (!names.includes(name)) names.push(name);
}
