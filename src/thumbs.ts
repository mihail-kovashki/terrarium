/**
 * Draws every plant small and on its own, for the catalogue under "More". Only
 * the dev server serves it, and `npm run pictures -- --plant-thumbs` saves them.
 */
import * as THREE from "three";
import { landscapeOf } from "./landscape";
import { materialsFor, shapeGeometry } from "./render/shape";
import { createStage } from "./render/stage";
import { MATURE_MS } from "./sim/growth";
import { itemShape } from "./sim/shapes";
import { SPECIES } from "./sim/species";

const SIZE = 160;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setPixelRatio(1);
renderer.setSize(SIZE * 2, SIZE * 2, false);
const { scene, dress } = createStage(renderer);
// Even daylight that favours no plant.
dress(landscapeOf("raked-garden"));
// Only the light is wanted, not what is behind the jar or the shadow on the table.
for (const child of scene.children) if (child instanceof THREE.Mesh) child.visible = false;

const small = Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE });
const context = small.getContext("2d")!;
context.imageSmoothingQuality = "high";
const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 30);
const box = new THREE.Box3();
const centre = new THREE.Vector3();
const extent = new THREE.Vector3();
const thumbs: Record<string, string> = {};
for (const kind of SPECIES.keys()) {
  const shape = itemShape(kind, 2, MATURE_MS * 0.8);
  const mesh = new THREE.Mesh(shapeGeometry(shape), materialsFor(shape).plain);
  scene.add(mesh);
  box.setFromObject(mesh);
  box.min.y = Math.max(box.min.y, 0);
  box.getCenter(centre);
  box.getSize(extent);
  const wide = Math.max(extent.y * 1.05 + Math.max(extent.x, extent.z) * 0.22, Math.hypot(extent.x, extent.z) * 0.86);
  camera.position.setFromSphericalCoords((wide * 0.5) / Math.tan((10 * Math.PI) / 180) * 1.04, 1.22, 0.45).add(centre);
  camera.lookAt(centre);
  renderer.render(scene, camera);
  context.clearRect(0, 0, SIZE, SIZE);
  context.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
  thumbs[kind] = small.toDataURL("image/webp", 0.82).split(",")[1]!;
  scene.remove(mesh);
  mesh.geometry.dispose();
}
Object.assign(window, { thumbs });
document.body.dataset.ready = "true";
