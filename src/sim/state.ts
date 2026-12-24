import type { Trail } from "./path";
import type { Hand } from "./hands";
import type { Find } from "./finds";
import type { Item } from "./items";
import type { Layer } from "./layers";
import type { Line } from "./lines";
import type { Furrow } from "./rake";
import type { Page } from "./pages";
import type { Piece } from "./scatter";
import { createSoil, type Soil } from "./soil";
import type { WaterLevel } from "./water";

/** Everything about a jar that is worth keeping between visits. */
export interface JarState {
  /** Source of all chance in this jar. Never changes once the jar is made. */
  seed: number;
  /** The name of its landscape, which decides how the jar looks and never what is in it. */
  landscape: string;
  /** Its shape, along with the vessel it is in. */
  soil: Soil;
  /** What the player poured and painted on the jar's own ground, from the bottom up. */
  layers: readonly Layer[];
  /** Small things strewn on the ground. */
  scatter: readonly Piece[];
  /** Lines the player drew through the layers at the glass, oldest first. */
  lines: readonly Line[];
  /** Where the player raked the ground, oldest first. */
  furrows: readonly Furrow[];
  /** Where feet went over the ground, oldest first. */
  trails: readonly Trail[];
  /** The level the player gave the water, or null while they leave it to the landscape. */
  water: WaterLevel;
  /** Everything in the jar, in the order it was put there. */
  items: Item[];
  nextId: number;
  /** How long the jar has been growing, in milliseconds. Plants can be older, when they were put in half grown. */
  age: number;
  /** What came by itself, oldest first. */
  finds: readonly Find[];
  /** The age up to which such things have happened, in milliseconds. */
  livedTo: number;
  /** What the jar remembers of itself, oldest first. */
  pages: readonly Page[];
  /** What the player writes about it now. It goes on the next page. */
  words: string;
  /** Whose hands it went through, oldest first. Empty for one that was never given away. */
  hands: readonly Hand[];
  /** It stayed here as it was while the same jar came back changed, so that both are kept. */
  aside: boolean;
  /** The time up to which everything has grown, in milliseconds since 1970. */
  lastSeen: number;
  /** Where the player was last looking from. */
  view: View;
}

export interface View {
  /** Angle around the jar, in radians. */
  azimuth: number;
  /** Angle down from straight above, in radians. */
  polar: number;
  distance: number;
  /** The point in the jar that is looked at. */
  at: { x: number; y: number; z: number };
}

/** The seed and the time come from outside, so that the simulation holds no chance or clock of its own. */
export function createJar(
  seed: number,
  now: number,
  landscape = "forest",
  soil: Soil = createSoil(seed),
): JarState {
  return {
    seed: seed >>> 0,
    landscape,
    soil,
    layers: [],
    scatter: [],
    lines: [],
    furrows: [],
    trails: [],
    water: null,
    items: [],
    nextId: 1,
    age: 0,
    finds: [],
    livedTo: 0,
    pages: [],
    hands: [],
    aside: false,
    words: "",
    lastSeen: now,
    view: { ...soil.vessel.view },
  };
}
