import * as THREE from "three";

/** The part of a model that turns by itself: where its hub is, which way its shaft points, and which vertices belong to it. */
export interface Turning {
  hub: THREE.Vector3;
  shaft: THREE.Vector3;
  /** 1 for each vertex that turns, and 0 for the rest. */
  part: Float32Array;
}

/**
 * Where a loaded part turns. Its origin is its hub and its z axis points along
 * the shaft. Packing moves the origin, so a packed part says where the hub was.
 */
export function axisOf(part: THREE.Object3D): Pick<Turning, "hub" | "shaft"> {
  const { hub } = part.userData as { hub?: THREE.Vector3Tuple };
  return {
    hub: hub ? new THREE.Vector3(...hub) : part.position.clone(),
    shaft: new THREE.Vector3(0, 0, 1).applyQuaternion(part.quaternion),
  };
}

/** How far it turns in a second in a wind of strength 1, in radians. */
const SPEED = 0.75;

/** Turns vertices around the shaft, and what they look towards. The wind of the jar tells how far they have come. */
export function addTurning(material: THREE.Material, { hub, shaft }: Turning, wind: { value: THREE.Vector3 }): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wind, hub: { value: hub }, shaft: { value: shaft } });
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        /* glsl */ `attribute float turning;
        uniform vec3 wind;
        uniform vec3 hub;
        uniform vec3 shaft;
        vec3 aroundShaft(vec3 v) {
          // Two mills in one jar are not in step.
          float angle = -${SPEED.toFixed(2)} * wind.x * wind.y * wind.z + modelMatrix[3].x * 3.0 + modelMatrix[3].z * 5.0;
          return v * cos(angle) + cross(shaft, v) * sin(angle) + shaft * dot(shaft, v) * (1.0 - cos(angle));
        }
        void main() {`,
      )
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nif (turning > 0.5) objectNormal = aroundShaft(objectNormal);")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nif (turning > 0.5) transformed = hub + aroundShaft(transformed - hub);");
  };
  // Otherwise it would share its program with models that stand still.
  material.customProgramCacheKey = () => "turning";
}

/** Draws its shadow as it turns. A shadow that stood still under moving sails would show. */
export function turningShadow(turning: Turning, wind: { value: THREE.Vector3 }): THREE.Material {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  addTurning(depth, turning, wind);
  return depth;
}
