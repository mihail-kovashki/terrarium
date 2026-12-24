import * as THREE from "three";

/** How the moving part of a model goes around its shaft. */
export type Motion = "spins" | "swings" | "points";

/** The part of a model that moves by itself: where its hub is, which way its shaft points, and which vertices belong to it. */
export interface Turning {
  motion: Motion;
  hub: THREE.Vector3;
  shaft: THREE.Vector3;
  /** Which way a weathercock's arrow points in the model. The others don't need it. */
  arrow: THREE.Vector3;
  /** 1 for each vertex that moves, and 0 for the rest. */
  part: Float32Array;
}

/** Anything else with a moving part turns as a mill does. */
export const motionOf = (model: string): Motion =>
  model.startsWith("ornament-swing-") ? "swings" : model.startsWith("ornament-weathercock-") ? "points" : "spins";

/** Where the arrow of a weathercock points in the moving part's own axes, as `assets-src/breeze.py` makes it. */
export const ARROW = new THREE.Vector3(Math.cos(THREE.MathUtils.degToRad(24)), -Math.sin(THREE.MathUtils.degToRad(24)), 0);

/**
 * Where a loaded part turns. Its origin is its hub and its z axis points along
 * the shaft. Packing moves the origin, so a packed part says where the hub was.
 */
export function axisOf(part: THREE.Object3D): Pick<Turning, "hub" | "shaft" | "arrow"> {
  const { hub } = part.userData as { hub?: THREE.Vector3Tuple };
  return {
    hub: hub ? new THREE.Vector3(...hub) : part.position.clone(),
    shaft: new THREE.Vector3(0, 0, 1).applyQuaternion(part.quaternion),
    arrow: ARROW.clone().applyQuaternion(part.quaternion),
  };
}

/** How far a swing may go to either side. The models are checked up to here. */
const FURTHEST = 25;

/**
 * The angle around the shaft in radians, from the wind (its strength, pace and
 * time) and from `own`, which differs from place to place, so that two of a
 * kind are not in step.
 */
const ANGLES: Record<Motion, string> = {
  spins: "return own - 0.75 * wind.x * wind.y * wind.z;",
  // A swing keeps its own time in any wind, as every pendulum does, and only goes further in a stronger one.
  swings: /* glsl */ `
          float reach = radians(min(wind.x * (7.0 + 2.0 * wind.x), ${FURTHEST.toFixed(1)}));
          return reach * (0.8 + 0.2 * sin(wind.z * 0.37 + own)) * sin(wind.z * 2.1 + own);`,
  // Every weathercock in the jar points to where the wind comes from, whichever way it was put down.
  points: /* glsl */ `
          vec2 now = (modelMatrix * vec4(arrow, 0.0)).xz;
          float t = wind.z * wind.y;
          float waver = min(0.1 + 0.16 * wind.x, 0.36) * (sin(t * 0.8 + own) + 0.5 * sin(t * 2.3 + own * 2.0));
          return atan(now.y, now.x) - (2.75 + waver);`,
};

/** Moves the part around its shaft, and what its faces look towards. */
export function addTurning(material: THREE.Material, { motion, hub, shaft, arrow }: Turning, wind: { value: THREE.Vector3 }): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wind, hub: { value: hub }, shaft: { value: shaft }, arrow: { value: arrow } });
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        /* glsl */ `attribute float turning;
        uniform vec3 wind;
        uniform vec3 hub;
        uniform vec3 shaft;
        uniform vec3 arrow;
        float angleNow() {
          float own = modelMatrix[3].x * 3.0 + modelMatrix[3].z * 5.0;
          ${ANGLES[motion]}
        }
        vec3 aroundShaft(vec3 v, float angle) {
          return v * cos(angle) + cross(shaft, v) * sin(angle) + shaft * dot(shaft, v) * (1.0 - cos(angle));
        }
        void main() {`,
      )
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nif (turning > 0.5) objectNormal = aroundShaft(objectNormal, angleNow());")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nif (turning > 0.5) transformed = hub + aroundShaft(transformed - hub, angleNow());");
  };
  // Otherwise it would share its program with models that stand still or move in another way.
  material.customProgramCacheKey = () => motion;
}

/** Draws its shadow as it moves. A shadow that stood still under moving sails would show. */
export function turningShadow(turning: Turning, wind: { value: THREE.Vector3 }): THREE.Material {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  addTurning(depth, turning, wind);
  return depth;
}
