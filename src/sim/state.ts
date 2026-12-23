import { createSoil, type Soil } from "./soil";

/** Everything about a jar that is worth keeping between visits. */
export interface JarState {
  /** Source of all chance in this jar. Never changes once the jar is made. */
  seed: number;
  soil: Soil;
  /** Where the player was last looking from. */
  view: View;
}

export interface View {
  /** Angle around the jar, in radians. */
  azimuth: number;
  /** Angle down from straight above, in radians. */
  polar: number;
  distance: number;
}

export const DEFAULT_VIEW: Readonly<View> = {
  azimuth: 0.45,
  polar: 1.14,
  distance: 7.6,
};

/** The seed comes from outside, so that the simulation holds no chance of its own. */
export function createJar(seed: number): JarState {
  return {
    seed: seed >>> 0,
    soil: createSoil(seed),
    view: { ...DEFAULT_VIEW },
  };
}
