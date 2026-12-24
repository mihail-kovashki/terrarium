import * as THREE from "three";
import type { Vessel } from "../sim/vessel";

/** Copies the square around the jar out of what was just drawn. It has to follow at once, because the browser clears the drawing afterwards. */
export function copyJar(drawing: HTMLCanvasElement, camera: THREE.Camera, { rim, half }: Vessel, into: HTMLCanvasElement): void {
  const middle = new THREE.Vector3(0, rim / 2, 0);
  const reach = Math.max(rim / 2, half.x) * 1.15;
  const above = new THREE.Vector3(0, reach, 0).applyQuaternion(camera.quaternion).add(middle).project(camera);
  const at = middle.project(camera);
  const side = Math.min(Math.abs(above.y - at.y) * drawing.height, drawing.width, drawing.height);
  const within = (center: number, size: number) => Math.min(Math.max(center - side / 2, 0), size - side);
  const x = within(((at.x + 1) / 2) * drawing.width, drawing.width);
  const y = within(((1 - at.y) / 2) * drawing.height, drawing.height);
  into.getContext("2d")!.drawImage(drawing, x, y, side, side, 0, 0, into.width, into.height);
}
