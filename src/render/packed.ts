import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/** Reads models, both as Blender writes them and as `scripts/pack-models.mjs` packs them for the finished game. */
export const modelLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** The shape of a model in plain numbers. Packed places are whole numbers, and the mesh says how large they are. */
export function unpacked(part: THREE.Mesh): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry().setIndex(part.geometry.index);
  for (const [name, packed] of Object.entries(part.geometry.attributes)) {
    const size = packed.itemSize;
    const plain = new Float32Array(packed.count * size);
    for (let i = 0; i < packed.count; i++) for (let k = 0; k < size; k++) plain[i * size + k] = packed.getComponent(i, k);
    geometry.setAttribute(name, new THREE.BufferAttribute(plain, size));
  }
  part.updateMatrix();
  return geometry.applyMatrix4(part.matrix);
}
