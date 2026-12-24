import * as THREE from "three";
import type { Landscape } from "../landscape";
import type { Daylight } from "./daylight";
import { shadeGlass } from "./glass";
import { createSky } from "./sky";
import { createTable } from "./table";
import type { Vessel } from "../sim/vessel";

export interface Stage {
  scene: THREE.Scene;
  /** What is behind the jar and the shadow it stands in, which can be left out. */
  around: readonly THREE.Object3D[];
  /** Gives the backdrop and the light the look of a landscape. */
  dress(look: Landscape): void;
  /** The same at one hour of the day. Cheap enough to call for every picture. */
  light(day: Daylight): void;
  /** Frees what it keeps on the graphics card, for one that is not shown again. */
  dispose(): void;
}

/** The room in the reflections is drawn again once its light has changed by this much, which nobody can see. */
const ROOM_STEP = 0.012;
/** How far the edges of the windows are blurred in it. */
const SOFT = 0.03;
/** How dark the shadow on the table is by day. */
const SHADE = 0.22;

/** A little less light from everywhere and a little more from one side, so that things have a light and a dark side. */
const FILL = 0.82;
const KEY = 1.14;

/** What is behind the jar, the table's soft shadow and the lighting. Without a vessel, nothing stands on the table. */
export function createStage(renderer: THREE.WebGLRenderer, vessel?: Vessel): Stage {
  const scene = new THREE.Scene();
  const behind = createSky();
  scene.add(behind.mesh);

  const studio = createStudio();
  let pmrem: THREE.PMREMGenerator | undefined = new THREE.PMREMGenerator(renderer);
  let room = pmrem.fromScene(studio.scene, SOFT);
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

  // The table is only ever seen by the shadow on it, so it has no edge anywhere.
  const shade = new THREE.ShadowMaterial({ opacity: SHADE });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), shade);
  table.position.y = -(vessel?.base ?? 0) - 0.005;
  table.receiveShadow = true;
  scene.add(table);
  const stands = vessel && createTable(vessel);
  if (stands) scene.add(stands.mesh);

  const dress = (look: Landscape) => {
    behind.dress(look);
    shade.color.set(shadeFor(look));
    sky.color.set(look.tint?.sky ?? "#ffffff");
    sky.groundColor.set(look.tint?.ground ?? "#ffffff");
    sky.intensity = look.tint?.strength ?? 0;
    scene.environmentIntensity = look.fill * FILL;
    key.color.set(look.light.color);
    key.intensity = look.light.strength * KEY;
    key.position.set(...look.light.from);
    stands?.dress(look, shade.color, gathers(look));
  };

  const window = new THREE.Color();
  const walls = new THREE.Color();
  return {
    scene,
    around: [behind.mesh, table, ...(stands ? [stands.mesh] : [])],
    dress,
    light(day) {
      dress(day.look);
      shade.color.set(day.shade.color);
      shade.opacity = SHADE * day.shade.strength;
      stands?.dress(day.look, shade.color, gathers(day.look) / day.shade.strength ** 2);
      window.set(day.room.window);
      walls.set(day.room.walls);
      shadeGlass(walls);
      if (apart(window, drawn.window) < ROOM_STEP && apart(walls, drawn.walls) < ROOM_STEP) return;
      drawn.window.copy(window);
      drawn.walls.copy(walls);
      studio.tint(window, walls);
      pmrem ??= new THREE.PMREMGenerator(renderer);
      const before = room;
      room = pmrem.fromScene(studio.scene, SOFT);
      scene.environment = room.texture;
      before.dispose();
    },
    dispose() {
      room.dispose();
      key.shadow.dispose();
      for (const { geometry, material } of [behind.mesh, table, ...(stands ? [stands.mesh] : []), ...studio.meshes]) {
        geometry.dispose();
        for (const one of [material].flat()) one.dispose();
      }
    },
  };
}

/** Works out the light of the room once more and keeps everything that takes, for `rehearseRoom`. */
export const createRoom = (renderer: THREE.WebGLRenderer): void => void new THREE.PMREMGenerator(renderer).fromScene(createStudio().scene, SOFT);

const apart = (a: THREE.Color, b: THREE.Color) =>
  Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

/** The colour of the shadow on the table. */
export const shadeFor = (look: Landscape): string => (isDark(look) ? "#000000" : "#4a4030");

/** The top of the backdrop, from 0 to 1 as the eye sees it. */
function brightness({ backdrop }: Landscape): number {
  const { r, g, b } = new THREE.Color(typeof backdrop === "string" ? backdrop : backdrop.top);
  return 0.21 * r + 0.72 * g + 0.07 * b;
}

/** Whether the backdrop is dark, as at night. */
export const isDark = (look: Landscape): boolean => brightness(look) < 0.16;

/** Whether it is night there at any hour, and not only a dark sky over a day. */
export const isAlwaysNight = (look: Landscape): boolean => isDark(look) && !look.daylit;

/** In a dim place the glass has no light to gather, and on paper nobody would draw it. */
const gathers = ({ fill, paper, filter }: Landscape): number => (paper || filter ? 0 : THREE.MathUtils.smoothstep(fill, 0.25, 0.5));

/** Whether light words are easier to read than dark ones on the top of the backdrop, where words stand. */
export const needsLightWords = (look: Landscape): boolean => brightness(look) < 0.33;

/**
 * What the glass reflects: a dim room with a large soft window on one side and
 * a weaker one opposite. It is only seen in reflections.
 */
function createStudio() {
  const studio = new THREE.Scene();
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  const colors: { material: THREE.MeshBasicMaterial; plain: THREE.Color }[] = [];
  const add = (mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>) => {
    colors.push({ material: mesh.material, plain: mesh.material.color.clone() });
    meshes.push(mesh);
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
    meshes,
    /** Colours the large window, and everything else. White leaves them as they are. */
    tint(window: THREE.Color, walls: THREE.Color) {
      for (const [i, { material, plain }] of colors.entries()) {
        material.color.copy(plain).multiply(i === 0 ? window : walls);
      }
    },
  };
}
