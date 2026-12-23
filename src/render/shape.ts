import * as THREE from "three";
import type { Shape } from "../sim/shapes/shape";

export function shapeGeometry(shape: Shape): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  setShape(geometry, shape);
  return geometry;
}

/** Gives a geometry a new shape, reusing its memory on the graphics card when the size allows. */
export function setShape(geometry: THREE.BufferGeometry, shape: Shape): void {
  const { positions, normals, colors, indices } = shape;
  const old = geometry.getAttribute("position");
  if (old?.array.length === positions.length && geometry.index?.count === indices.length) {
    for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colors })) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.array.set(values);
      attribute.needsUpdate = true;
    }
    if (!sameValues(geometry.index.array, indices)) {
      geometry.index.array.set(indices);
      geometry.index.needsUpdate = true;
    }
  } else {
    geometry.dispose();
    // Copies, because the attribute's array is written to above.
    geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals.slice(), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors.slice(), 3));
    geometry.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

const sameValues = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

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
