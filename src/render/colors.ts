import * as THREE from "three";

/** A colour on the way from one to another. At both ends it is exactly that colour, as it was written. */
export const blend = (from: string, to: string, t: number): string =>
  t <= 0 ? from : t >= 1 ? to : `#${new THREE.Color(from).lerp(new THREE.Color(to), t).getHexString()}`;
