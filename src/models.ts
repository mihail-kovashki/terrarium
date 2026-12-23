/**
 * A page for judging Blender models in the game's own light: a row for each
 * family, with its shapes side by side. Only the dev server serves it.
 *
 * /models.html?names=rock-river,wood-forest&landscape=forest&ground=c7a678
 */
import * as THREE from "three";
import { FAMILIES, modelsOf } from "./app/models";
import { landscapeOf } from "./landscape";
import { createOrbitCamera } from "./render/camera";
import { loadModels, materialsFor, shapeGeometry } from "./render/shape";
import { createStage } from "./render/stage";
import { itemShape } from "./sim/shapes";

const params = new URLSearchParams(location.search);
const number = (name: string, fallback: number) => Number(params.get(name) ?? fallback);
const names = params.get("names")?.split(",");
const gap = number("gap", 0.8);

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const { scene, dress } = createStage(renderer);
dress(landscapeOf(params.get("landscape") ?? "forest"));
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: `#${params.get("ground") ?? "43322a"}`, roughness: 1 }),
);
ground.receiveShadow = true;
scene.add(ground);

const rows = FAMILIES.filter(({ kind, look }) => !names || names.includes(`${kind}-${look}`));
await loadModels(rows.flatMap(modelsOf));
for (const [row, family] of rows.entries()) {
  const models = modelsOf(family);
  for (const [column, name] of models.entries()) {
    const shape = itemShape(family.kind, 1, 0, name);
    const mesh = new THREE.Mesh(shapeGeometry(shape), materialsFor(shape).plain);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set((column - (models.length - 1) / 2) * gap, 0, (row - (rows.length - 1) / 2) * gap);
    scene.add(mesh);
  }
}

const view = { azimuth: number("azimuth", 0), polar: number("polar", 1.05), distance: number("distance", 3.4) };
const orbit = createOrbitCamera(canvas, view);
// Closer than the game allows.
orbit.controls.minDistance = 0.8;
orbit.controls.target.set(0, 0.2, 0);
orbit.camera.position.setFromSphericalCoords(view.distance, view.polar, view.azimuth).add(orbit.controls.target);
orbit.camera.aspect = window.innerWidth / window.innerHeight;
orbit.camera.updateProjectionMatrix();

renderer.setAnimationLoop(() => {
  orbit.controls.update();
  renderer.render(scene, orbit.camera);
});
Object.assign(window, { ready: true });
