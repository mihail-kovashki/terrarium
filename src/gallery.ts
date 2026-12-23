/**
 * A page for looking at plants while making them: seeds from back to front,
 * ages from left to right. Only the dev server serves it.
 *
 * /gallery.html?kind=fern&seeds=1,2,3&days=0,1,3,7,14
 * /gallery.html?kind=fern,moss shows a row of each kind instead, with the first seed
 */
import * as THREE from "three";
import { landscapeOf } from "./landscape";
import { createOrbitCamera } from "./render/camera";
import { MATERIALS, shapeGeometry } from "./render/shape";
import { createStage } from "./render/stage";
import { itemShape } from "./sim/shapes";
import { DAY_MS } from "./sim/growth";

const params = new URLSearchParams(location.search);
const kinds = (params.get("kind") ?? "fern").split(",");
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
dress(landscapeOf(params.get("landscape") ?? "forest"));
const rows = kinds.length > 1 ? kinds.map((kind) => ({ kind, seed: seeds[0]! })) : seeds.map((seed) => ({ kind: kinds[0]!, seed }));
for (const [row, { kind, seed }] of rows.entries()) {
  for (const [column, day] of days.entries()) {
    const shape = itemShape(kind, seed, day * DAY_MS);
    const mesh = new THREE.Mesh(shapeGeometry(shape), MATERIALS.plain);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(
      (column - (days.length - 1) / 2) * gap,
      0,
      (row - (rows.length - 1) / 2) * gap,
    );
    scene.add(mesh);
    console.info(kind, seed, `day ${day}`, `${shape.indices.length / 3} triangles`);
  }
}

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
  document.body.dataset.ready = "true";
});
