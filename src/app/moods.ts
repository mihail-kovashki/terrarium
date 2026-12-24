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

/** The storybook side is a guest in the game: it is found by whoever looks for it. */
export const STORYBOOK = "Storybook";

/** Each reads what a landscape already says about itself, so that a new one finds its own place. */
export const MOODS: readonly Mood[] = [
  { label: STORYBOOK, suits: ({ group }) => group === "Storybook" },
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

/** Every landscape that can be chosen. Those that were retired are only for the jars that have them. */
export const OFFERED: ReadonlyMap<string, Landscape> = new Map([...LANDSCAPES].filter(([, { retired }]) => !retired));

export const inMood = ({ suits }: Mood): string[] =>
  [...OFFERED].filter(([, landscape]) => suits(landscape)).map(([name]) => name);

/** The twelve to begin with: each shows something the others don't, and between them they fill every round vessel. */
export const START_HERE: readonly string[] = [
  "mossy-forest",
  "blossom-hill",
  "red-canyon",
  "sunken-reef",
  "white-atoll",
  "aurora-snow",
  "waterfall-gorge",
  "lighthouse-dusk",
  "mushroom-hollow",
  "floating-islands",
  "forgotten-greenhouse",
  "moonlit-dunes",
];

/** Any landscape but the present one. Only who is looking at the mood Storybook gets one of those, and then nothing else. */
export function surprise(current: string, mood: string | undefined, random: () => number): string {
  const others = [...OFFERED].filter(([name, { group }]) => name !== current && (group === "Storybook") === (mood === STORYBOOK)).map(([name]) => name);
  return others[Math.floor(random() * others.length)] ?? current;
}
