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
  "garden",
  "storybook",
  "buildings and ruins",
  "sea and shore",
  "fossils and crystals",
  "ornaments",
];

/** Compares groups by that order, but the nearest ones come before all others. */
const byGroup = (nearest: readonly string[]) => {
  const order = [...nearest, ...ORDER.filter((group) => !nearest.includes(group))];
  const place = (group: string) => (order.includes(group) ? order.indexOf(group) : order.length);
  return (a: string, b: string) => place(a) - place(b) || a.localeCompare(b);
};

/** The groups that have something in them. */
export const groupsOf = (offers: readonly Offer[], nearest: readonly string[] = []): string[] =>
  [...new Set(offers.map(({ group }) => group))].sort(byGroup(nearest));

/** The things in a group, or everything, with groups together and names in order. */
export function inGroup(offers: readonly Offer[], group: string | undefined, nearest: readonly string[] = []): Offer[] {
  const compare = byGroup(nearest);
  return offers
    .filter((offer) => group === undefined || offer.group === group)
    .sort((a, b) => compare(a.group, b.group) || a.label.localeCompare(b.label));
}

/** The things that every typed word fits, by name, group or another word for it. Those whose name alone fits come first. */
export function matching(offers: readonly Offer[], typed: string): Offer[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  const named = offers.filter(({ label }) => has(label));
  return [...named, ...offers.filter((offer) => !named.includes(offer) && has(`${offer.label} ${offer.group} ${offer.also}`))];
}
