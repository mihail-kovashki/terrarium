import measured from "./footprints.json";

/** How much room a model takes, measured from its file by assets-src/build.py. */
interface Footprint {
  /** The outermost points of the whole model, seen from above. */
  outline: [x: number, z: number][];
  /** How far from its middle it touches the ground, along x and z. */
  base: [x: number, z: number];
  height: number;
}

const FOOTPRINTS = new Map(Object.entries(measured as unknown as Record<string, Footprint>));

/** The first models have none, and keep to the outline of their kind. */
export const footprintOf = (model: string | null | undefined): Footprint | undefined =>
  model ? FOOTPRINTS.get(model) : undefined;
