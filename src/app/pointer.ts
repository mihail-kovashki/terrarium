import * as THREE from "three";

/** Turns pointer positions on the canvas into rays into the scene. */
export function createPicker(canvas: HTMLCanvasElement, camera: THREE.Camera) {
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector2();
  return (event: PointerEvent): THREE.Raycaster => {
    const box = canvas.getBoundingClientRect();
    point.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    );
    raycaster.setFromCamera(point, camera);
    return raycaster;
  };
}

/** How far one pixel of pointer travel reaches in the scene, at some distance from the camera. */
export function unitsPerPixel(
  camera: THREE.PerspectiveCamera,
  distance: number,
  canvasHeight: number,
): number {
  return (
    (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
    canvasHeight
  );
}
