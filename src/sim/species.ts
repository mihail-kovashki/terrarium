import type { Shape } from "./shapes/shape";

/** The groups that plants are shown in when there are many to choose from. */
export type PlantGroup = "ground cover" | "ferns and leaves" | "grasses" | "dry" | "flowers" | "trees" | "fungi" | "water";

/** How easily each group moves in the wind. */
const SWAYS: Record<PlantGroup, number> = {
  "ground cover": 0.1,
  "ferns and leaves": 0.5,
  grasses: 1,
  dry: 0,
  flowers: 0.8,
  trees: 0.4,
  fungi: 0.06,
  water: 0.9,
};

/** What a plant's leaves turn to in autumn, or how they stay as they are: evergreen ones still have a spring, and `never` has no seasons at all. One that `withers` turns to gold, and its petals dry in winter. One that `blossoms` turns to crimson, petals and all. */
export type Turning = "never" | "evergreen" | "gold" | "russet" | "crimson" | "withers" | "blossoms";

const TURNS: Record<PlantGroup, Turning> = {
  "ground cover": "evergreen",
  "ferns and leaves": "russet",
  grasses: "gold",
  dry: "never",
  flowers: "withers",
  trees: "gold",
  fungi: "never",
  water: "never",
};

export const turningOf = ({ turns, group }: Species): Turning => turns ?? TURNS[group];

export const swayOf = ({ sways, group }: Species): number => sways ?? SWAYS[group];

/** A kind of plant. Every file in `plants/` is one, and its file name is the kind's name in a save. */
export interface Species {
  /** Its name for the player. */
  label: string;
  group: PlantGroup;
  /** How far from its middle its foot reaches. Only this has to stay inside the glass, because leaves bend at it. */
  foot: number;
  /** For a plant whose leaves lie on the water: how deep the water is that it is drawn for. Its stalks then reach to where the water really stands. */
  floats?: number;
  /** It follows steep sides and climbs over rocks, as moss does. One that is `rooted` leans up them from a foot on the ground. Other plants stand upright on their foot. */
  clings?: boolean | "rooted";
  /** How easily it moves in the wind, from 0 to 1. Left out, it moves as its group usually does. */
  sways?: number;
  /** What its leaves do in autumn. Left out, they do as its group usually does. */
  turns?: Turning;
  /** What it sounds like when it is put down: a few overlapping brushes, each a leaf or two moving. */
  rustle: { brushes: number; spread: number; frequency: number; fade: number; level: number };
  /**
   * The plant for a seed, from 0 when planted to 1 when mature. The same numbers always give the same plant.
   * `elder` then runs from 0 to 1 over the rest of its first year. A plant that leaves it out stays as it is.
   */
  grow(seed: number, growth: number, elder: number): Shape;
}

const files = import.meta.glob<{ default: Species }>("./plants/*.ts", { eager: true });

export const SPECIES: ReadonlyMap<string, Species> = new Map(
  Object.entries(files).map(([path, file]) => [path.slice("./plants/".length, -".ts".length), file.default]),
);
