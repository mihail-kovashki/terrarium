import * as THREE from "three";

/** A finger hides what is under it, so what it holds is held this far above it, in pixels. */
const ABOVE_FINGER = 44;
/** Something that was under the finger when it was taken up rises to there over this much of the way, in pixels. */
const RISES = 48;

/** Leaves are thin, so a pointer that just misses one still finds it. In pixels. */
export const NEARBY = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]] as const;

/** Up to so many pixels a press is a click and not a drag. A finger rolls a little when it is lifted. */
export const slopOf = ({ pointerType }: PointerEvent): number => (pointerType === "touch" ? 10 : 4);

/** How far from the pointer a thing in hand is held, once the pointer has gone this far with it. Only a finger is in the way. */
export const heldAbove = ({ pointerType }: PointerEvent, gone = Infinity): readonly [number, number] =>
  pointerType === "touch" ? [0, -ABOVE_FINGER * Math.min(gone / RISES, 1)] : [0, 0];

/** Turns pointer positions on the canvas, moved by some pixels if asked, into rays into the scene. */
export function createPicker(canvas: HTMLCanvasElement, camera: THREE.Camera) {
  const raycaster = new THREE.Raycaster();
  const point = new THREE.Vector2();
  return (
    event: MouseEvent,
    [right, down]: readonly [number, number] = [0, 0],
  ): THREE.Raycaster => {
    const box = canvas.getBoundingClientRect();
    point.set(
      ((event.clientX + right - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY + down - box.top) / box.height) * 2,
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

export type Picker = ReturnType<typeof createPicker>;
