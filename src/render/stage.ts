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
  const plain = new THREE.Color();
  const fade = createFade();

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(createStudio(), 0.03).texture;
  pmrem.dispose();

  const sky = new THREE.HemisphereLight();
  scene.add(sky);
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
  const shade = new THREE.ShadowMaterial({ opacity: 0.22 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), shade);
  table.position.y = -0.005;
  table.receiveShadow = true;
  scene.add(table);

  return {
    scene,
    dress(look) {
      const { backdrop } = look;
      scene.background = typeof backdrop === "string" ? plain.set(backdrop) : fade.draw(backdrop.top, backdrop.bottom);
      shade.color.set(isDark(look) ? "#000000" : "#4a4030");
      sky.color.set(look.tint?.sky ?? "#ffffff");
      sky.groundColor.set(look.tint?.ground ?? "#ffffff");
      sky.intensity = look.tint?.strength ?? 0;
      scene.environmentIntensity = look.fill;
      key.color.set(look.light.color);
      key.intensity = look.light.strength;
      key.position.set(...look.light.from);
    },
  };
}

/** Whether the backdrop is dark, so that what is written on it has to be light. */
export function isDark({ backdrop }: Landscape): boolean {
  const { r, g, b } = new THREE.Color(typeof backdrop === "string" ? backdrop : backdrop.top);
  return 0.21 * r + 0.72 * g + 0.07 * b < 0.16;
}

/** One picture that is drawn again when its colours change, so that dressing can happen on every frame. */
function createFade() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 4, height: 512 });
  const context = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let drawn = "";
  return {
    draw(top: string, bottom: string): THREE.Texture {
      if (drawn === top + bottom) return texture;
      drawn = top + bottom;
      const gradient = context.createLinearGradient(0, 40, 0, 470);
      gradient.addColorStop(0, top);
      gradient.addColorStop(1, bottom);
      context.fillStyle = gradient;
      context.fillRect(0, 0, 4, 512);
      texture.needsUpdate = true;
      return texture;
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
