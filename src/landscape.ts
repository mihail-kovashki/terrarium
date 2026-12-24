import type { Climate as Comes } from "./sim/finds";
import { layArt, type SandArt } from "./sim/sandArt";
import type { FishKind } from "./sim/shapes/fish";
import type { Feature } from "./sim/terrain";
import { layTerrain } from "./sim/terrain";
import { createJar, type JarState } from "./sim/state";
import { JAR } from "./sim/jar";
import { FLOOR, type Vessel } from "./sim/vessel";
import { VESSELS } from "./sim/vessels";
import { DRY } from "./sim/water";

/** In the order they are listed. */
export const LANDSCAPE_GROUPS = [
  "Woods",
  "Mountains and moors",
  "Meadows and gardens",
  "Dry places",
  "Coasts",
  "Water",
  "Winter",
  "Night",
  "Far places",
  "Imagined",
  "Storybook",
] as const;
export type LandscapeGroup = (typeof LANDSCAPE_GROUPS)[number];

/**
 * Everything that makes one kind of place. Every file in `landscapes/` is one,
 * and its file name is the name a jar saves. A landscape decides how a jar
 * starts and how it looks, and never what can be placed in it.
 */
/** Kinds of year, each with four seasons of its own, in `render/years.ts`. */
export type Climate = "woodland" | "meadow" | "heights" | "mild" | "desert" | "tropics" | "coast";

export interface Landscape {
  /** Its name for the player. */
  label: string;
  /** The heading it is listed under when starting a new jar. */
  group: LandscapeGroup;
  /** How it feels, in a few words. */
  feel: string;
  /** No longer offered, because another one does the same better. Jars that have it keep it. */
  retired?: true;
  /** What it looks best in, by the vessel's name: the jar when left out. The player can choose any other. */
  vessel?: string;
  /** The shape of a new jar's ground. Changing a jar's landscape later leaves its ground alone. */
  terrain: readonly Feature[];
  /** One colour, or one at the top that turns into another at the bottom. */
  backdrop: string | { top: string; bottom: string };
  /** It is dark, but only from dusk, so that a night still comes. */
  dusk?: true;
  /** Its sky is dark, as under trees or before a storm, but it is day there. Evening and night come as anywhere. Without it or `dusk`, a dark place is the same at any hour. */
  daylit?: true;
  /** What is far behind the jar. Keep it faint: the jar is the only sharp thing in the picture. */
  sky?: {
    /** A skyline in three rows, each paler than the one before it. Heights are parts of the screen. */
    horizon?: { shape: "hills" | "peaks" | "trees" | "dunes" | "sea"; color: string; height: number; shows?: number; from?: number };
    /** Also for a low sun. x is from the middle of the first view, y up from the bottom, both in heights of the screen. */
    moon?: { x: number; y: number; size: number; color: string; halo?: number };
    /** How many stars, from 0 to 1. */
    stars?: number;
    /** Northern lights. */
    lights?: { low: string; high: string; strength: number };
    /** How brightly windows are lit on the far hills. Only a night brings them. */
    windows?: number;
  };
  /** The one light that casts shadows. It comes from the front when z is above 0, and lower means longer shadows. */
  light: { color: string; strength: number; from: readonly [x: number, y: number, z: number] };
  /** The even light from all around, which is also what the glass reflects. About 0.6 in daylight. */
  fill: number;
  /** A tint for the light from above and for what the ground throws back. */
  tint?: { sky: string; ground: string; strength: number };
  ground: Ground;
  water?: Water;
  /** How far a skin of ice has grown from the banks over still water, from 0 to 1. Winter brings it. */
  ice?: number;
  /** Which fish live there when it is in an aquarium. Those of a river when left out. */
  fish?: FishKind;
  /** What has settled on the upper side of everything in the jar, such as snow or ash. It is only weather, and changes no item. */
  dusting?: { color: string; amount: number };
  /** Low mist, thickest at its foot. Heights are from the jar's floor, as for water. */
  mist?: { color: string; amount: number; from: number; to: number };
  /** Water that runs down over the ground, from the first of these points to the last. It keeps to the lowest ground nearby. */
  brook?: { path: readonly (readonly [x: number, z: number])[]; width: number };
  /** A filter over the whole picture, as in CSS, for places that are drawn rather than seen. */
  filter?: string;
  /** What kind of year passes there. Left out where a season would be wrong, as in a cave, under water or where it is always winter. As it was made, it is summer. */
  seasons?: Climate;
  /** What only its nights have. The day knows nothing of it. */
  night?: Night;
  /** Its water is the sea, which glows a little at night. */
  sea?: true;
  /** What comes by itself, when it is not what the group and the ground say. */
  comes?: Comes;
  /** How plants move, from 0 for still. A light breeze when left out. Under water it is slower and wider. */
  wind?: { strength: number; pace?: number };
  /** Everything looks folded from paper: flat faces, plain colours and no shine. */
  paper?: boolean;
  /** Rain on the outside of the glass, from 0 to 1. */
  rain?: number;
  /** Tiny things in the air or the water: snow, spores, fireflies or bubbles. */
  specks?: { color: string; count: number; size: number; from: number; to: number; glow?: number; /** How fast they rise, or fall when negative, in jar units a second. */ moves?: number; sways?: number };
  /** What can be heard there. One or two are enough, and many places are best left silent. */
  sounds?: readonly PlaceSound[];
  /** Under a roof of rock, or in a room. Sounds come back from the walls, and little is heard of what lives outside. */
  indoors?: "cave" | "room";
  /** What comes first in the bar: plants by kind, and models by family, such as "rock-river". */
  first: readonly string[];
  /** Layers of sand that a new jar starts with, while that is being tried. */
  art?: SandArt;
  /**
   * A planting that shows it at its best, for its picture. Each is a name as in
   * `first`, or one model such as "rock-craggy-tall", then x and z as for `terrain`, and if wanted a size and a turn. Things
   * rest on what comes before them.
   */
  sample: readonly (readonly [name: string, x: number, z: number, scale?: number, turn?: number])[];
}

/** What a place has only after dark, so that its night is more than a darker day. One of these is enough. */
export interface Night {
  /** Small lights that belong there, from `render/nightGlow.ts`. */
  glow?: NightGlowKind;
  /** Northern lights, which also colour what lies under them. */
  lights?: { low: string; high: string; strength: number };
  /** Its mist sinks, and the moon shines on it. */
  mist?: { color: string; amount: number; from: number; to: number };
  /** Windows are lit on the far hills, from 0 to 1. */
  windows?: number;
  /** No fireflies come, because it is too cold for them or they would be too much. */
  noFireflies?: true;
  /** Who else is heard there after dark, when neither its group nor its water says so. */
  calls?: readonly ("crickets" | "frogs")[];
}

/** Moons in every pool, stars on still water, marsh lights, glow-worms, glowing wood, somebody's eyes, or fireflies that flash as one. */
export type NightGlowKind = "moons" | "stars" | "wisps" | "worms" | "foxfire" | "eyes" | "chorus";

/** What can be heard in a place, very quietly. */
export type PlaceSound = "wind" | "waves" | "stream" | "waterfall" | "rain" | "crickets" | "birds" | "drips" | "underwater" | "leaves";

/** What the ground sounds like as it moves. */
export type GroundSound = "soil" | "sand" | "grit" | "leaves" | "snow" | "pebbles";

/** How the ground looks. Sizes are in jar units, where the jar is 2.3 across. Amounts run from 0 to 1. */
export interface Ground {
  /** Soil when left out. */
  sound?: GroundSound;
  color: string;
  /** Lighter or darker crumbs in it, and how much they stand out. */
  crumbs: string;
  crumbsShow: number;
  /** How fine it is: 1 for crumbly soil, 3 for sand. */
  fine?: number;
  /** Wet or icy ground shines, from 0 for dry to 1 for ice. */
  gloss?: number;
  /** Something else that covers part of it, such as moss, snow or salt. Later ones lie on top. At most three. */
  patches?: readonly Patch[];
  /** Ripples left by wind or water. */
  ripples?: { size: number; depth: number; towards: number };
  /** Dried mud, ice or lava. With `glow`, light comes up through the cracks. */
  cracks?: { size: number; width: number; color: string; glow?: number };
  /** Lines raked into it, which flow around rocks in rings. */
  raked?: { size: number; depth: number; towards: number };
  /** Fallen leaves, petals or needles. More of them lie in the hollows. */
  litter?: { colors: readonly [string, string, string]; amount: number; size: number; narrow?: number };
  /** Small stones lying on it. */
  pebbles?: Stones & { amount: number };
  /** What shows through the glass below the ground itself, from the bottom up. At most five. */
  layers?: readonly Layer[];
}

export interface Patch {
  color: string;
  /** How much of the ground it covers. */
  amount: number;
  /** How large its patches are. */
  size: number;
  /** Keeps to ground between these heights. */
  between?: readonly [low: number, high: number];
  /** Keeps to level ground, as snow does. */
  level?: boolean;
  /** Soft and deep like moss, rather than flat like a stain. */
  fuzzy?: boolean;
  /** Shallow water: flat, and it shines as much as `gloss` says. */
  wet?: boolean;
  /** Whether it grows thin towards its edge, as melting snow does, instead of ending there. */
  thins?: boolean;
}

export interface Stones {
  size: number;
  dark: string;
  light: string;
}

export interface Layer {
  /** Its top, in jar units above the jar's floor. The level ground of a new jar is at about 0.42. */
  to: number;
  color: string;
  /** A second colour streaked through it. */
  streaks?: string;
  /** How uneven its top is. */
  wavy?: number;
  stones?: Stones;
}

export interface Water {
  /** It is too warm to freeze in winter. */
  warm?: boolean;
  /** Its height above the jar's floor. The level ground of a new jar is at about 0.42, and the shoulder of the jar at 1.8. */
  level: number;
  shallow: string;
  deep: string;
  /** How far one can see into it, in jar units. */
  clear: number;
  /** How much more it mirrors than a pond does, from 0 to 1 for a perfect mirror. */
  mirror?: number;
  /** How strongly the bright lines that light draws through ripples show on what lies under it. */
  ripples?: number;
}

const files = import.meta.glob<{ default: Landscape }>("./landscapes/*.ts", { eager: true });

export const LANDSCAPES: ReadonlyMap<string, Landscape> = new Map(
  Object.entries(files).map(([path, file]) => [path.slice("./landscapes/".length, -".ts".length), file.default]),
);

export { FIRST_LANDSCAPE } from "./firstLandscape";
/** How a jar shows whose landscape this version does not know. It stays the same when another one comes first. */
const UNKNOWN = "forest";

/** A jar can come from a version with more landscapes than this one. It then looks like a forest and keeps its own name. */
export const landscapeOf = (name: string): Landscape =>
  LANDSCAPES.get(name) ?? LANDSCAPES.get(UNKNOWN)!;

/** Whether snow lies there. */
export const isWinter = ({ ground }: Landscape): boolean => ground.sound === "snow";

/** What a landscape is shown in and starts in, unless the player chooses something else. */
export const vesselOf = (name: string): Vessel => VESSELS.get(landscapeOf(name).vessel ?? JAR.name) ?? JAR;

/** The seed of every landscape's picture: of its ground, its sand and all that stands in it. */
export const PICTURE_SEED = 7;

/**
 * A new, empty jar, with the ground of its landscape, and its layers of sand if those are wanted. The ground is
 * the picture's, so that what stands in the picture also fits here. The jar's own seed is for what happens in it.
 */
export function newJar(
  name: string,
  seed: number,
  now: number,
  vessel?: Vessel,
  withArt = false,
  groundSeed = PICTURE_SEED,
): JarState {
  const { terrain, art } = landscapeOf(name);
  const jar = createJar(seed, now, name, layTerrain(groundSeed, terrain, vessel));
  return withArt && art ? { ...jar, ...layArt(jar.soil, groundSeed, art) } : jar;
}

/** Water where the landscape says nothing about it: a dark, still pool. */
const POOL = { shallow: "#3f4537", deep: "#0d1a18", clear: 0.11 };
/** The same for an aquarium, which is there to be looked into. */
export const AQUARIUM = { shallow: "#cfe6df", deep: "#4f9a9b", clear: 5, ripples: 0.5 };

/** How water looks in a vessel, wherever it stands. */
export const waterLook = ({ water }: Pick<Landscape, "water">, vessel: Vessel): Omit<Water, "level"> =>
  water ?? (vessel.water === undefined ? POOL : AQUARIUM);

/** The level a landscape gives its water, in jar units as the simulation counts them. */
export const waterOf = ({ water, brook }: Landscape): number | undefined =>
  // Running water needs dry land beside it, also in a vessel that would otherwise be full.
  water ? FLOOR + water.level : brook && DRY;
