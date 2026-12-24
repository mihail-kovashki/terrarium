import type { Offer, Offers } from "./offers";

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
  "storybook belongings",
  "buildings and ruins",
  "sea and shore",
  "fossils and crystals",
  "ornaments",
];

/** What the catalogue on the bench is sorted into: fewer and larger than the groups, so that their names fit in one row. */
const FAMILIES: Readonly<Record<string, readonly string[]>> = {
  plants: ["ground cover", "ferns and leaves", "grasses", "flowers", "dry", "fungi", "water"],
  trees: ["trees"],
  "rocks and wood": ["rocks", "wood"],
  "garden and houses": ["garden", "buildings and ruins"],
  "shells and crystals": ["sea and shore", "fossils and crystals"],
  storybook: ["storybook", "storybook belongings"],
};

export const FOR_THIS_PLACE = "for this place";

const familyOf = (group: string): string =>
  Object.keys(FAMILIES).find((family) => FAMILIES[family]!.includes(group)) ?? group;

/** What suits this landscape, and then the families that have something in them. A group without a family is one itself. */
export function familiesOf(offers: readonly Offer[]): string[] {
  const found = new Set(offers.map(({ group }) => familyOf(group)));
  return [FOR_THIS_PLACE, ...Object.keys(FAMILIES).filter((family) => found.has(family)), ...[...found].filter((family) => !(family in FAMILIES))];
}

/** The things in a family. What suits the landscape begins with what lies on the bench. */
export function inFamily({ first, more, nearest }: Offers, family: string): Offer[] {
  const all = inGroup([...first, ...more], undefined);
  if (family !== FOR_THIS_PLACE) return all.filter(({ group }) => familyOf(group) === family);
  return [...first, ...all.filter((offer) => nearest.includes(offer.group) && !first.includes(offer))];
}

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
