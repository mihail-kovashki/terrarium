import * as THREE from "three";
import type { Shape } from "../sim/shapes/shape";

export function shapeGeometry(shape: Shape): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(shape.positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(shape.normals, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(shape.colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(shape.indices, 1));
  return geometry;
}

const material = (brightness: number) =>
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(brightness),
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

/** Everything in the jar is coloured by its vertices, so these three cover it all. */
export const MATERIALS = {
  plain: material(1),
  hovered: material(1.14),
  selected: material(1.2),
};
