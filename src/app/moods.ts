import { LANDSCAPES, waterOf, type Landscape } from "../landscape";
import { isDark } from "../render/stage";
import { SPECIES } from "../sim/species";

/** A way into the landscapes for who knows how it should feel, and not yet what it should be. */
export interface Mood {
  label: string;
  suits(landscape: Landscape): boolean;
}

/** Whether at least half of what grows in its picture likes it dry. */
const dryPlanted = ({ sample }: Landscape): boolean => {
  const plants = sample.flatMap(([name]) => SPECIES.get(name) ?? []);
  return plants.length >= 3 && plants.filter(({ group }) => group === "dry").length * 2 >= plants.length;
};

const flowers = ({ sample }: Landscape): number =>
  sample.filter(([name]) => name === "cherry" || SPECIES.get(name)?.group === "flowers").length;

/** Each reads what a landscape already says about itself, so that a new one finds its own place. */
export const MOODS: readonly Mood[] = [
  {
    label: "Green and close",
    suits: (landscape) => landscape.group === "Woods" || (landscape.group === "Meadows and gardens" && landscape.sample.length > 7 && flowers(landscape) < 2 && !dryPlanted(landscape)),
  },
  { label: "In flower", suits: (landscape) => flowers(landscape) >= 2 },
  { label: "By the water", suits: (landscape) => waterOf(landscape) !== undefined || landscape.group === "Coasts" },
  { label: "Warm and dry", suits: (landscape) => landscape.group === "Dry places" || dryPlanted(landscape) },
  { label: "Cold and clear", suits: ({ group }) => group === "Winter" || group === "Mountains and moors" },
  { label: "After dark", suits: isDark },
  { label: "Room to breathe", suits: ({ sample }) => sample.length <= 7 },
  { label: "Dreamt up", suits: ({ group }) => group === "Imagined" || group === "Far places" },
];

export const inMood = ({ suits }: Mood): string[] =>
  [...LANDSCAPES].filter(([, landscape]) => suits(landscape)).map(([name]) => name);

/** Some landscapes to begin with, as different from each other as can be. `random` gives numbers from 0 up to 1. */
export function aFew(count: number, random: () => number): string[] {
  const shuffled = [...LANDSCAPES]
    .map(([name, { group }]) => ({ name, group, at: random() }))
    .sort((a, b) => a.at - b.at);
  const groups = new Set<string>();
  const fresh = shuffled.filter(({ group }) => !groups.has(group) && groups.add(group));
  return [...new Set([...fresh, ...shuffled])].slice(0, count).map(({ name }) => name);
}

/** Any landscape but the present one. */
export function surprise(current: string, random: () => number): string {
  const others = [...LANDSCAPES.keys()].filter((name) => name !== current);
  return others[Math.floor(random() * others.length)] ?? current;
}
