import * as THREE from "three";
import type { Landscape } from "../landscape";
import { fish, fishLength, type FishKind } from "../sim/shapes/fish";
import { canSwim, createShoal, stepShoal, type Pool, type Shoal } from "../sim/shoal";
import { shapeGeometry } from "./shape";

const MOST_FISH = 9;

export interface FishView {
  mesh: THREE.InstancedMesh;
  /** Whether any are there. */
  readonly out: boolean;
  dress(look: Landscape): void;
  /** Lets them swim on, if there is water enough. With no seconds they only show where they are. */
  step(pool: Pool | undefined, seconds: number): void;
}

/** All fish are one mesh. Their bodies bend in the shader, so moving them costs next to nothing. */
export function createFish(seed: number): FishView {
  const swims = new THREE.InstancedBufferAttribute(new Float32Array(MOST_FISH * 2), 2);
  const bodyLength = { value: 1 };
  const material = createMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide }), bodyLength);
  const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), material, MOST_FISH);
  mesh.customDepthMaterial = createMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), bodyLength);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;

  let shown: FishKind | undefined;
  let shoal: Shoal | undefined;
  const place = new THREE.Object3D();
  place.rotation.order = "YZX";
  return {
    mesh,
    get out() {
      return mesh.visible;
    },
    dress({ fish: kind = "neon" }) {
      if (kind === shown) return;
      shown = kind;
      mesh.geometry.dispose();
      mesh.geometry = shapeGeometry(fish(kind)).setAttribute("swims", swims);
      bodyLength.value = fishLength(kind);
    },
    step(pool, seconds) {
      mesh.visible = !!pool && canSwim(pool);
      if (!pool || !mesh.visible) return;
      shoal ??= createShoal(seed, MOST_FISH, pool);
      if (seconds > 0) stepShoal(shoal, pool, seconds);
      shoal.fish.forEach(({ x, y, z, turn, rise, bend, size, beat }, i) => {
        place.position.set(x, y, z);
        // It leans into a turn a little.
        place.rotation.set(bend * 0.2, turn, rise);
        place.scale.setScalar(size);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
        swims.setXY(i, beat % (Math.PI * 2), bend);
      });
      mesh.instanceMatrix.needsUpdate = true;
      swims.needsUpdate = true;
    },
  };
}

function createMaterial<T extends THREE.Material>(material: T, bodyLength: THREE.IUniform<number>): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bodyLength = bodyLength;
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "uniform float bodyLength;\nattribute vec2 swims;\nattribute float glow;\nvarying float vGlow;\nvoid main() {\n  vGlow = glow;")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        // A wave runs from behind the head to the tail and grows on the way.
        float back = clamp(0.62 - position.x / bodyLength, 0.0, 1.3);
        transformed.z += bodyLength * back * back * (0.1 * sin(swims.x - back * 3.2) + 0.2 * swims.y);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying float vGlow;\nvoid main() {")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vGlow;");
  };
  material.customProgramCacheKey = () => `fish ${material.type}`;
  return material;
}
