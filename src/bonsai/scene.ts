import * as THREE from "three";
import type { Landscape } from "../landscape";
import { goAround } from "../render/around";
import { createSoilView } from "../render/soil";
import { createShade } from "../render/shade";
import { createStage } from "../render/stage";
import { ItemsView } from "../render/items";
import { dressItems } from "../render/shape";
import { TRAY, TRAY_WALL } from "../sim/bonsai/tray";
import { MATURE_MS } from "../sim/growth";
import { groundHeight } from "../sim/ground";
import { isPlant, nextItem, placeItem } from "../sim/items";
import { createJar } from "../sim/state";
import { layTerrain } from "../sim/terrain";

/** The light and the ground of the tray. It is written as a landscape, because that is what everything here can read. */
const LOOK: Landscape = {
  label: "Bonsai tray",
  group: "Meadows and gardens",
  feel: "Quiet and bare",
  terrain: [
    { kind: "level", height: -0.12 },
    { kind: "mound", x: -0.18, z: -0.05, height: 0.17, width: 0.62 },
    { kind: "rough", height: 0.008, size: 0.3 },
  ],
  backdrop: { top: "#cfccc0", bottom: "#e9e4d7" },
  light: { color: "#fff3df", strength: 3, from: [3.4, 6.2, 3.2] },
  fill: 0.6,
  ground: {
    color: "#4a3a2e",
    crumbs: "#8b7a66",
    crumbsShow: 0.5,
    patches: [{ color: "#56692f", amount: 0.7, size: 0.35, fuzzy: true }],
  },
  first: [],
  sample: [],
};

export const STONE = "rock-craggy-tall";
/** What lies around the tree, where in the tray and how large. */
const AROUND: readonly (readonly [kind: string, x: number, z: number, scale: number])[] = [
  ["rock", 0.46, -0.12, 0.6],
  ["moss", 0.04, 0.24, 0.6],
  ["moss", -0.5, 0.12, 0.6],
  ["moss", 0.5, 0.16, 0.6],
];
/** How far from the middle anything casts a shadow. */
const SHADED = 2.6;
/** Where the tree stands. */
const FOOT = { x: -0.15, z: -0.03 };

/** The tray with its moss and a stone, which has to be loaded, and the light on it. It has no glass, and otherwise all of it is what a jar is made of. */
export function createTrayScene(renderer: THREE.WebGLRenderer) {
  const state = createJar(7, 0, "forest", layTerrain(7, LOOK.terrain, TRAY));
  for (const [kind, x, z, scale] of AROUND) {
    const item = nextItem(state, kind, { x, z, scale }, kind === "rock" ? [STONE] : []);
    if (isPlant(kind)) item.age = MATURE_MS;
    placeItem(state, item);
  }
  const { scene, dress } = createStage(renderer, TRAY);
  // The tray needs less of the table in its shadow than a jar, so the shadows of the leaves can be finer.
  scene.traverse((light) => {
    if (!(light instanceof THREE.DirectionalLight) || !light.castShadow) return;
    const { camera } = light.shadow;
    [camera.left, camera.right, camera.bottom, camera.top] = [-SHADED, SHADED, -SHADED, SHADED];
    camera.updateProjectionMatrix();
  });
  dress(LOOK);
  dressItems(LOOK, TRAY);
  const soil = createSoilView(state.soil);
  soil.dress(LOOK);
  const items = new ItemsView(state);
  for (let i = 0; i < 200 && items.step(state.soil, 0.05); i++);
  scene.add(soil.mesh, items.group, createTray());
  const foot = new THREE.Vector3(FOOT.x, groundHeight(items.lying.tops, FOOT.x, FOOT.z), FOOT.z);
  return { scene, foot, shade: createShade(renderer, scene, TRAY) };
}

/** Glazed clay on four low feet. A stand-in until there is one made in Blender. */
function createTray(): THREE.Object3D {
  const { innerRadius: r, rim, core } = TRAY;
  const rows = [
    [0, 0.06], [r + 0.02, 0.06], [r + 0.045, 0.075], [r + 0.052, 0.1], [r + TRAY_WALL - 0.012, rim - 0.075], [r + TRAY_WALL - 0.012, rim - 0.06],
    [r + TRAY_WALL + 0.018, rim - 0.05], [r + TRAY_WALL + 0.02, rim - 0.008], [r + TRAY_WALL + 0.008, rim], [r + 0.03, rim], [r + 0.018, rim - 0.012], [r + 0.018, rim - 0.12],
  ] as const;
  const steps = goAround(TRAY, 96);
  const positions = rows.flatMap(([radius, y]) => steps.flatMap(({ cx, cz, nx, nz }) => (radius === 0 ? [0, y, 0] : [cx + nx * radius, y, cz + nz * radius])));
  const indices: number[] = [];
  for (let row = 0; row < rows.length - 1; row++) {
    for (let i = 0; i < steps.length - 1; i++) {
      const [a, b] = [row * steps.length + i, (row + 1) * steps.length + i];
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The way around ends where it began, and should not show a seam there.
  const normals = geometry.getAttribute("normal");
  for (let row = 0; row < rows.length; row++) {
    const [a, b] = [row * steps.length, (row + 1) * steps.length - 1];
    const [x, y, z] = [normals.getX(a) + normals.getX(b), normals.getY(a) + normals.getY(b), normals.getZ(a) + normals.getZ(b)];
    const long = Math.hypot(x, y, z) || 1;
    for (const at of [a, b]) normals.setXYZ(at, x / long, y / long, z / long);
  }
  const glaze = new THREE.MeshStandardMaterial({ color: "#41585c", roughness: 0.36, side: THREE.DoubleSide });
  const tray = new THREE.Group();
  tray.add(new THREE.Mesh(geometry, glaze));
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.075, 20), glaze);
    foot.position.set(x * (core.x + 0.06), 0.037, z * (core.z + 0.06));
    tray.add(foot);
  }
  for (const part of tray.children) part.castShadow = part.receiveShadow = true;
  return tray;
}
