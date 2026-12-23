/**
 * A page for looking at plants while making them: seeds from back to front,
 * ages from left to right. Only the dev server serves it.
 *
 * /gallery.html?kind=fern&seeds=1,2,3&days=0,1,3,7,14
 *
 * With families of Blender models instead, each has a row, with its shapes side by side:
 *
 * /gallery.html?models=rock-river,wood-forest&ground=c7a678
 *
 * With families of Blender models instead, each gets a row on the ground it lies on:
 *
 * /gallery.html?models=rock-river,wood-forest
 */
import * as THREE from "three";
import { FAMILIES, modelsOf } from "./app/models";
import { createOrbitCamera } from "./render/camera";
import { LOOKS } from "./render/landscapes";
import { loadModels, materialsFor, MATERIALS, shapeGeometry } from "./render/shape";
import { createStage } from "./render/stage";
import type { ItemKind } from "./sim/items";
import { FIRST_LANDSCAPE } from "./sim/landscapes";
import { itemShape } from "./sim/shapes";
import type { Shape } from "./sim/shapes/shape";
import { DAY_MS } from "./sim/growth";

const params = new URLSearchParams(location.search);
const kind = (params.get("kind") ?? "fern") as ItemKind;
const list = (name: string, fallback: string) =>
  (params.get(name) ?? fallback).split(",").map(Number);
const seeds = list("seeds", "1,2,3");
const days = list("days", "0,1,3,7,14");
const gap = Number(params.get("gap") ?? 1.1);

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);

const { scene, dress } = createStage(renderer);
dress(LOOKS[FIRST_LANDSCAPE]);

function put(shape: Shape, material: THREE.Material, x: number, z: number) {
  const mesh = new THREE.Mesh(shapeGeometry(shape), material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, 0, z);
  scene.add(mesh);
}

const wanted = params.get("models")?.split(",");
if (wanted) {
  const rows = FAMILIES.filter(({ kind, look }) => wanted.includes(`${kind}-${look}`));
  await loadModels(rows.flatMap(({ kind, look }) => modelsOf(kind as ItemKind, look)));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: `#${params.get("ground") ?? "43322a"}`, roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  for (const [row, { kind, look }] of rows.entries()) {
    const models = modelsOf(kind as ItemKind, look);
    for (const [column, name] of models.entries()) {
      const shape = itemShape(kind as ItemKind, 1, 0, name);
      put(shape, materialsFor(shape).plain, (column - (models.length - 1) / 2) * gap, (row - (rows.length - 1) / 2) * gap);
    }
  }
} else {
  for (const [row, seed] of seeds.entries()) {
    for (const [column, day] of days.entries()) {
      const shape = itemShape(kind, seed, day * DAY_MS);
      put(shape, MATERIALS.plain, (column - (days.length - 1) / 2) * gap, (row - (seeds.length - 1) / 2) * gap);
      console.info(kind, seed, `day ${day}`, `${shape.indices.length / 3} triangles`);
    }
  }
}
Object.assign(window, { ready: true });

const view = {
  azimuth: Number(params.get("azimuth") ?? 0),
  polar: Number(params.get("polar") ?? 0.95),
  distance: Number(params.get("distance") ?? 9),
};
const orbit = createOrbitCamera(canvas, view);
// Closer and lower than the game allows.
orbit.controls.minDistance = 0.8;
orbit.controls.target.set(0, 0.2, 0);
orbit.camera.position
  .setFromSphericalCoords(view.distance, view.polar, view.azimuth)
  .add(orbit.controls.target);
orbit.camera.aspect = window.innerWidth / window.innerHeight;
orbit.camera.updateProjectionMatrix();

renderer.setAnimationLoop(() => {
  orbit.controls.update();
  renderer.render(scene, orbit.camera);
});
