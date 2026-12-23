import * as THREE from "three";
import type { Landscape } from "../landscape";
import type { Daylight } from "./daylight";
import { shadeGlass } from "./glass";

export interface Stage {
  scene: THREE.Scene;
  /** Gives the backdrop and the light the look of a landscape. */
  dress(look: Landscape): void;
  /** The same at one hour of the day. Cheap enough to call for every picture. */
  light(day: Daylight): void;
}

/** The room in the reflections is drawn again once its light has changed by this much, which nobody can see. */
const ROOM_STEP = 0.012;
/** How dark the shadow on the table is by day. */
const SHADE = 0.22;

/** The plain backdrop, the table's soft shadow and the lighting. */
export function createStage(renderer: THREE.WebGLRenderer): Stage {
  const scene = new THREE.Scene();
  const plain = new THREE.Color();
  const fade = createFade();

  const studio = createStudio();
  let pmrem: THREE.PMREMGenerator | undefined = new THREE.PMREMGenerator(renderer);
  let room = pmrem.fromScene(studio.scene, 0.03);
  scene.environment = room.texture;
  pmrem.dispose();
  pmrem = undefined;
  /** What the room was last drawn with. */
  const drawn = { window: new THREE.Color("#ffffff"), walls: new THREE.Color("#ffffff") };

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
  const shade = new THREE.ShadowMaterial({ opacity: SHADE });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), shade);
  table.position.y = -0.005;
  table.receiveShadow = true;
  scene.add(table);

  const dress = (look: Landscape) => {
    const { backdrop } = look;
    scene.background = typeof backdrop === "string" ? plain.set(backdrop) : fade.draw(backdrop.top, backdrop.bottom);
    shade.color.set(shadeFor(look));
    sky.color.set(look.tint?.sky ?? "#ffffff");
    sky.groundColor.set(look.tint?.ground ?? "#ffffff");
    sky.intensity = look.tint?.strength ?? 0;
    scene.environmentIntensity = look.fill;
    key.color.set(look.light.color);
    key.intensity = look.light.strength;
    key.position.set(...look.light.from);
  };

  const window = new THREE.Color();
  const walls = new THREE.Color();
  return {
    scene,
    dress,
    light(day) {
      dress(day.look);
      shade.color.set(day.shade.color);
      shade.opacity = SHADE * day.shade.strength;
      window.set(day.room.window);
      walls.set(day.room.walls);
      shadeGlass(walls);
      if (apart(window, drawn.window) < ROOM_STEP && apart(walls, drawn.walls) < ROOM_STEP) return;
      drawn.window.copy(window);
      drawn.walls.copy(walls);
      studio.tint(window, walls);
      pmrem ??= new THREE.PMREMGenerator(renderer);
      const before = room;
      room = pmrem.fromScene(studio.scene, 0.03);
      scene.environment = room.texture;
      before.dispose();
    },
  };
}

const apart = (a: THREE.Color, b: THREE.Color) =>
  Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

/** The colour of the shadow on the table. */
export const shadeFor = (look: Landscape): string => (isDark(look) ? "#000000" : "#4a4030");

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
function createStudio() {
  const studio = new THREE.Scene();
  const colors: { material: THREE.MeshBasicMaterial; plain: THREE.Color }[] = [];
  const add = (mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>) => {
    colors.push({ material: mesh.material, plain: mesh.material.color.clone() });
    studio.add(mesh);
  };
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
    add(mesh);
  };

  // The large window comes first.
  panel("#fff4e2", 9, [5, 7], [8, 5, 5]);
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 16),
      new THREE.MeshBasicMaterial({ color: "#a9a89f", side: THREE.BackSide }),
    ),
  );
  panel("#dfe9f2", 3, [3, 8], [-9, 3, -2]);
  panel("#ffffff", 4, [8, 8], [0, 12, 0]);
  return {
    scene: studio,
    /** Colours the large window, and everything else. White leaves them as they are. */
    tint(window: THREE.Color, walls: THREE.Color) {
      for (const [i, { material, plain }] of colors.entries()) {
        material.color.copy(plain).multiply(i === 0 ? window : walls);
      }
    },
  };
}
