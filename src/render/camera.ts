import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { View } from "../sim/state";

const TARGET = new THREE.Vector3(0, 1.15, 0);

export interface OrbitCamera {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  view(): View;
}

/** A camera that circles the jar and never goes under the table or into the glass. */
export function createOrbitCamera(
  canvas: HTMLCanvasElement,
  view: View,
): OrbitCamera {
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.6;
  controls.minDistance = 3.6;
  controls.maxDistance = 11;
  controls.minPolarAngle = 0.3;
  controls.maxPolarAngle = 1.52;

  camera.position
    .setFromSphericalCoords(view.distance, view.polar, view.azimuth)
    .add(TARGET);
  controls.update();

  return {
    camera,
    controls,
    view: () => ({
      azimuth: controls.getAzimuthalAngle(),
      polar: controls.getPolarAngle(),
      distance: controls.getDistance(),
    }),
  };
}
