import * as THREE from "three";

/** How bright a colour is to the eye, from 0 to 1. */
export function brightnessOf(color: string): number {
  const { r, g, b } = new THREE.Color(color);
  return (0.21 * r + 0.72 * g + 0.07 * b) ** (1 / 2.2);
}

/** A colour on the way from one to another. At both ends it is exactly that colour, as it was written. */
export const blend = (from: string, to: string, t: number): string =>
  t <= 0 ? from : t >= 1 ? to : `#${new THREE.Color(from).lerp(new THREE.Color(to), t).getHexString()}`;
