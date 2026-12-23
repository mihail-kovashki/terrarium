import { createRandom, deriveSeed } from "./random";
import { createSoil, heapSoil, type Soil } from "./soil";

/**
 * What kind of place a jar is. A landscape decides how the ground looks, the
 * light and what is offered first, and none of that is the simulation's
 * business. Here it only gives a new jar the shape of its ground.
 */
export type Landscape = "forest";

export const FIRST_LANDSCAPE: Landscape = "forest";

const GROUNDS: Record<Landscape, (seed: number) => Soil> = {
  forest: forestFloor,
};

/** A low mound towards the back, as seen from where a new jar is first looked at, and a smaller one beside it. */
function forestFloor(seed: number): Soil {
  const random = createRandom(deriveSeed(seed, 2));
  const around = (angle: number, distance: number) => ({
    x: Math.sin(angle) * distance,
    z: Math.cos(angle) * distance,
  });
  const back = Math.PI + 1 + (random() - 0.5) * 0.8;
  return heapSoil(createSoil(seed), [
    { ...around(back, 0.42 + random() * 0.1), height: 0.23 + random() * 0.05, width: 0.46 },
    { ...around(back + 2.3 + random() * 0.6, 0.55), height: 0.07, width: 0.35 },
  ]);
}

export const isLandscape = (value: unknown): value is Landscape =>
  typeof value === "string" && Object.hasOwn(GROUNDS, value);

/** The ground of a new jar. Changing the landscape later leaves the ground as it is by then. */
export const startingSoil = (landscape: Landscape, seed: number): Soil => GROUNDS[landscape](seed);
