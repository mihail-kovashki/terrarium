import * as THREE from "three";
import { JAR } from "../sim/jar";

/** Placeholder glass. Issue #3 decides how it is really drawn. */
export function createJarMesh(): THREE.Mesh {
  const outline = [...JAR.outer, ...[...JAR.inner].reverse()];
  const geometry = new THREE.LatheGeometry(
    outline.map(([r, y]) => new THREE.Vector2(r, y)),
    96,
  );
  const material = new THREE.MeshStandardMaterial({
    color: "#e4efea",
    roughness: 0.05,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const jar = new THREE.Mesh(geometry, material);
  jar.castShadow = true;
  return jar;
}
