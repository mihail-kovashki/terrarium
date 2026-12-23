/** Everything about a jar that is worth keeping between visits. */
export interface JarState {
  /** Source of all chance in this jar. Never changes once the jar is made. */
  seed: number;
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
  polar: 1.3,
  distance: 7,
};

/** The seed comes from outside, so that the simulation holds no chance of its own. */
export function createJar(seed: number): JarState {
  return { seed: seed >>> 0, view: { ...DEFAULT_VIEW } };
}
