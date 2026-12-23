import * as THREE from "three";
import type { Landscape } from "../landscape";

export interface Stage {
  scene: THREE.Scene;
  /** Gives the backdrop and the light the look of a landscape. */
  dress(look: Landscape): void;
}

/** The plain backdrop, the table's soft shadow and the lighting. */
export function createStage(renderer: THREE.WebGLRenderer): Stage {
  const scene = new THREE.Scene();
  const backdrop = new THREE.Color();
  scene.background = backdrop;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(createStudio(), 0.03).texture;
  pmrem.dispose();

  const key = new THREE.DirectionalLight();
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -4;
  key.shadow.camera.right = key.shadow.camera.top = 4;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 14;
  key.shadow.radius = 6;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  // The table is only ever seen by the shadow on it, so the backdrop stays plain.
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ color: "#4a4030", opacity: 0.22 }),
  );
  table.position.y = -0.005;
  table.receiveShadow = true;
  scene.add(table);

  return {
    scene,
    dress(look) {
      backdrop.set(look.backdrop);
      scene.environmentIntensity = look.fill;
      key.color.set(look.light.color);
      key.intensity = look.light.strength;
      key.position.set(...look.light.from);
    },
  };
}

/**
 * What the glass reflects: a dim room with a large soft window on one side and
 * a weaker one opposite. It is only seen in reflections.
 */
function createStudio(): THREE.Scene {
  const studio = new THREE.Scene();
  const panel = (
    color: string,
    strength: number,
    size: [number, number],
    position: [number, number, number],
  ) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(strength),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };

  studio.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 16),
      new THREE.MeshBasicMaterial({ color: "#a9a89f", side: THREE.BackSide }),
    ),
  );
  panel("#fff4e2", 9, [5, 7], [8, 5, 5]);
  panel("#dfe9f2", 3, [3, 8], [-9, 3, -2]);
  panel("#ffffff", 4, [8, 8], [0, 12, 0]);
  return studio;
}
