import * as THREE from "three";
import type { Landscape } from "../landscape";
import type { JarState } from "../sim/state";

/** Where the flame is in each model that has one, from its foot. */
const FLAMES: ReadonlyMap<string, number> = new Map([
  ["ornament-lantern-tall", 0.342],
  ["ornament-lantern-snow", 0.19],
]);
/** More would cost time for every point on the screen. Any further ones still show their flame. */
const LIGHTS = 3;
const FLAME = new THREE.Color("#ffb65c");

export interface Lamps {
  group: THREE.Group;
  /** They come on as it gets dark. */
  dress(look: Pick<Landscape, "fill">): void;
  /** Keeps the light in the lamps as they are moved about. */
  follow(items: THREE.Group, state: JarState): void;
}

/** The light of lanterns. The lights are always there, because adding one later makes every material start again. */
export function createLamps(): Lamps {
  const group = new THREE.Group();
  const lights = Array.from({ length: LIGHTS }, () => {
    const light = new THREE.PointLight(FLAME, 0, 1.9, 1.7);
    group.add(light);
    return light;
  });
  const flames: THREE.Mesh[] = [];
  const shape = new THREE.SphereGeometry(0.026, 12, 8).scale(1, 1.25, 1);
  const material = new THREE.MeshBasicMaterial({ color: FLAME, toneMapped: false });
  let dark = 0;

  return {
    group,
    dress({ fill }) {
      dark = 1 - THREE.MathUtils.smoothstep(fill, 0.25, 0.6);
      material.color.copy(FLAME).multiplyScalar(0.35 + 0.65 * dark);
    },
    follow(items, state) {
      const lit = new Map<number, number>();
      for (const { id, model } of state.items) {
        const height = model === null ? undefined : FLAMES.get(model);
        if (height !== undefined) lit.set(id, height);
      }
      let used = 0;
      if (lit.size > 0) {
        for (const mesh of items.children) {
          const height = lit.get(mesh.userData.id as number);
          if (height === undefined) continue;
          const flame = (flames[used] ??= new THREE.Mesh(shape, material));
          group.add(flame);
          flame.visible = true;
          flame.position.set(0, height, 0).applyMatrix4(mesh.matrixWorld);
          flame.scale.copy(mesh.scale);
          const light = lights[used];
          if (light) {
            light.position.copy(flame.position);
            light.intensity = 0.6 * dark * mesh.scale.y;
          }
          used++;
        }
      }
      for (let i = used; i < flames.length; i++) flames[i]!.visible = false;
      for (let i = used; i < lights.length; i++) lights[i]!.intensity = 0;
    },
  };
}
