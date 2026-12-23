import { createSoil, type Soil } from "./soil";

/**
 * What kind of place a jar is. A landscape decides how the ground looks, the
 * light and what is offered first, and none of that is the simulation's
 * business. Here it only gives a new jar the shape of its ground.
 */
export type Landscape = "forest";

export const FIRST_LANDSCAPE: Landscape = "forest";

const GROUNDS: Record<Landscape, (seed: number) => Soil> = {
  forest: createSoil,
};

export const isLandscape = (value: unknown): value is Landscape =>
  typeof value === "string" && Object.hasOwn(GROUNDS, value);

/** The ground of a new jar. Changing the landscape later leaves the ground as it is by then. */
export const startingSoil = (landscape: Landscape, seed: number): Soil => GROUNDS[landscape](seed);
