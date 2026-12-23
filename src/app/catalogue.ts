import type { Offer } from "./offers";

/** The order groups are shown in. Any other group comes after these. */
const ORDER = [
  "ground cover",
  "ferns and leaves",
  "grasses",
  "flowers",
  "dry",
  "fungi",
  "trees",
  "water",
  "rocks",
  "wood",
  "ornaments",
];
const place = (group: string) => (ORDER.includes(group) ? ORDER.indexOf(group) : ORDER.length);

/** The groups that have something in them. */
export const groupsOf = (offers: readonly Offer[]): string[] =>
  [...new Set(offers.map(({ group }) => group))].sort((a, b) => place(a) - place(b) || a.localeCompare(b));

/** The things in a group, or everything, with groups together and names in order. */
export const inGroup = (offers: readonly Offer[], group: string | undefined): Offer[] =>
  offers
    .filter((offer) => group === undefined || offer.group === group)
    .sort((a, b) => place(a.group) - place(b.group) || a.group.localeCompare(b.group) || a.label.localeCompare(b.label));

/** The things whose name or group has every word that was typed. */
export function matching(offers: readonly Offer[], typed: string): Offer[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return offers.filter(({ label, group }) => {
    const text = `${label} ${group}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
