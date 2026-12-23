import type { Feature } from "./sim/terrain";
import { layTerrain } from "./sim/terrain";
import { createJar, type JarState } from "./sim/state";

/**
 * Everything that makes one kind of place. Every file in `landscapes/` is one,
 * and its file name is the name a jar saves. A landscape decides how a jar
 * starts and how it looks, and never what can be placed in it.
 */
export interface Landscape {
  /** Its name for the player. */
  label: string;
  /** How it feels, in a few words. */
  feel: string;
  /** The shape of a new jar's ground. Changing a jar's landscape later leaves its ground alone. */
  terrain: readonly Feature[];
  backdrop: string;
  light: { color: string; strength: number; from: readonly [x: number, y: number, z: number] };
  /** The even light from all around. */
  fill: number;
  ground: {
    color: string;
    /** The lighter crumbs in the soil, and how much they stand out. */
    crumbs: string;
    crumbsShow: number;
    /** The stones at the bottom, seen through the glass, from dark to light. */
    stones?: { dark: string; light: string };
  };
  /** What comes first in the bar: plants by kind, and models by family, such as "rock-river". */
  first: readonly string[];
  /**
   * A planting that shows it at its best, for its picture. Each is a name as in
   * `first`, then x and z as for `terrain`, and if wanted a size and a turn. Things
   * rest on what comes before them.
   */
  sample: readonly (readonly [name: string, x: number, z: number, scale?: number, turn?: number])[];
}

const files = import.meta.glob<{ default: Landscape }>("./landscapes/*.ts", { eager: true });

export const LANDSCAPES: ReadonlyMap<string, Landscape> = new Map(
  Object.entries(files).map(([path, file]) => [path.slice("./landscapes/".length, -".ts".length), file.default]),
);

export const FIRST_LANDSCAPE = "forest";

/** A jar can come from a version with more landscapes than this one. It then looks like a forest and keeps its own name. */
export const landscapeOf = (name: string): Landscape =>
  LANDSCAPES.get(name) ?? LANDSCAPES.get(FIRST_LANDSCAPE)!;

/** A new, empty jar, with the ground of its landscape. */
export const newJar = (name: string, seed: number, now: number): JarState =>
  createJar(seed, now, name, layTerrain(seed, landscapeOf(name).terrain));
