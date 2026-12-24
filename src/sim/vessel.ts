import type { View } from "./state";

/**
 * What a terrarium is kept in. One unit is about ten centimetres and y = 0 is
 * the table. Both the simulation (what fits inside) and the renderer (the glass)
 * read the shape from here, so they can never disagree about where the glass is.
 *
 * Seen from above, every vessel is a rectangle with round corners. In a jar the
 * rectangle has no size at all, which leaves a circle.
 */
export interface Vessel {
  /** The name a save keeps. */
  name: string;
  /** Its name for the player. */
  label: string;
  /** Half the size of the rectangle between the middles of its round corners. */
  core: { readonly x: number; readonly z: number };
  /** The widest inside radius of the corners. For a jar, that of the jar. */
  innerRadius: number;
  /** Half its inside size: the core and the radius together. */
  half: { readonly x: number; readonly z: number };
  /** Height of the open rim. */
  rim: number;
  /** Up to this height the inside is at its widest. Above it, it narrows towards the neck. */
  shoulder: number;
  /** The radius of the corners at each height, from the middle of the bottom up. */
  outer: readonly ProfilePoint[];
  inner: readonly ProfilePoint[];
  /** Points of the soil's grid, `CELL` apart, which reach exactly from wall to wall. */
  grid: { readonly columns: number; readonly rows: number };
  /** The angle from which a new one is seen, which decides where the left and right of a landscape are. */
  front: number;
  /** Where the player first looks from. */
  view: Readonly<View>;
  /** Nothing can stand out at its top, where `rim` is the height of the glass inside. */
  closed?: boolean;
  /** How far below the glass the table is, for one that stands on a base. */
  base?: number;
  /** How far that base reaches from the core. As far as the round wooden one when left out. */
  baseReach?: number;
  /** How high what stands in it reaches, for one that is far lower than that. The rim when left out. */
  stands?: number;
  /** It is made of clay instead of glass, so it gathers no light on the table. */
  clay?: boolean;
  /** The file with its glass, made in Blender. Without one, the glass is made from the silhouette. */
  glass?: string;
  /** How high it is filled with water, unless the player or the landscape says otherwise. */
  water?: number;
}

/** A point on a vessel's silhouette: the radius of its corners, and height. */
export type ProfilePoint = readonly [radius: number, height: number];

/** Every vessel has its inside floor at this height, so that heights in a landscape mean the same in all of them. */
export const FLOOR = 0.1;
/** Thickness of the glass. */
export const WALL = 0.055;

/** Soil is kept on a grid this fine in every vessel. The jar's inside, 2.29 across, is 48 of them. */
export const CELL = 2.29 / 48;
/** Whatever lies on the soil is measured on a finer grid over the same ground. */
const FINER = 2.5;
export const FINE_CELL = CELL / FINER;

/** The size of the finer grid. */
export function fineGrid({ grid }: Vessel): { columns: number; rows: number } {
  return { columns: (grid.columns - 1) * FINER + 1, rows: (grid.rows - 1) * FINER + 1 };
}

const limit = (value: number, most: number) => Math.min(Math.max(value, -most), most);

/** How far a spot is from the core. Up to the radius, it is inside. */
export function fromCore({ core }: Vessel, x: number, z: number): number {
  return Math.hypot(x - limit(x, core.x), z - limit(z, core.z));
}

/** The nearest spot that is no further from the core than this. */
export function pullIn(vessel: Vessel, x: number, z: number, radius: number): [x: number, z: number] {
  const distance = fromCore(vessel, x, z);
  if (distance <= radius) return [x, z];
  const [cx, cz] = [limit(x, vessel.core.x), limit(z, vessel.core.z)];
  const part = radius / distance;
  return [cx + (x - cx) * part, cz + (z - cz) * part];
}

/** A silhouette as plain numbers, because its radius is asked for at every point of every plant. */
interface Silhouette {
  radii: Float64Array;
  heights: Float64Array;
  narrowest: number;
}
const silhouettes = new WeakMap<Vessel, Silhouette>();
function silhouetteOf(vessel: Vessel): Silhouette {
  const known = silhouettes.get(vessel);
  if (known) return known;
  const radii = Float64Array.from(vessel.inner, ([radius]) => radius);
  // The first point is only the middle of the floor.
  const made = { radii, heights: Float64Array.from(vessel.inner, ([, height]) => height), narrowest: Math.min(...radii.subarray(1)) };
  silhouettes.set(vessel, made);
  return made;
}

/** Inside radius of the corners at a height, or 0 above the rim and below the floor. */
export function innerRadiusAt(vessel: Vessel, height: number): number {
  if (height < FLOOR || height > vessel.rim) return 0;
  const { radii, heights } = silhouetteOf(vessel);
  for (let i = 1; i < heights.length; i++) {
    const y1 = heights[i]!;
    if (height <= y1) {
      const [r0, y0, r1] = [radii[i - 1]!, heights[i - 1]!, radii[i]!];
      return y1 === y0 ? r1 : r0 + ((r1 - r0) * (height - y0)) / (y1 - y0);
    }
  }
  return 0;
}

/** The radius at the narrowest place of a vessel. Closer to the core than this, nothing above the floor meets the glass. */
export const narrowestRadius = (vessel: Vessel): number => silhouetteOf(vessel).narrowest;

/** The rounded edge between the bottom and the wall, as part of a silhouette. */
export function roundedFoot(radius: number, corner: number, bottom: number): ProfilePoint[] {
  return Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * (Math.PI / 2);
    return [radius - corner + Math.sin(a) * corner, bottom + corner - Math.cos(a) * corner] as const;
  });
}
