import * as THREE from "three";
import { prepare } from "./prepare";
import { createRoom } from "./stage";

let renderer: THREE.WebGLRenderer | undefined;
/** What draws the jar. There is one for the page, which can be asked for before the game itself starts. */
export const rendererOn = (canvas: HTMLCanvasElement): THREE.WebGLRenderer => (renderer ??= new THREE.WebGLRenderer({ canvas, antialias: true }));

/**
 * Has the programs for the light of the room made in the background. three.js works that light out in one go, and
 * the page would stand still for half a second or more until the browser has made one program after the other.
 * So it is gone through once without drawing anything, only to see what it would draw.
 */
export async function rehearseRoom(canvas: HTMLCanvasElement): Promise<void> {
  const renderer = rendererOn(canvas);
  const wanted: { thing: THREE.Mesh; scene: THREE.Object3D; camera: THREE.Camera; target: THREE.WebGLRenderTarget | null }[] = [];
  const known = new Set<THREE.Material>();
  const draw = renderer.render;
  renderer.render = (scene, camera) =>
    scene.traverse((one) => {
      const { material, geometry } = one as Partial<THREE.Mesh>;
      if (!material || !geometry || Array.isArray(material) || known.has(material)) return;
      known.add(material);
      // A thing of its own, because the same one is used again and again with other materials.
      wanted.push({ thing: new THREE.Mesh(geometry, material), scene, camera, target: renderer.getRenderTarget() as THREE.WebGLRenderTarget | null });
    });
  try {
    // Not thrown away, because the programs would go with it.
    createRoom(renderer);
  } finally {
    renderer.render = draw;
  }
  await Promise.all(wanted.map(({ thing, scene, camera, target }) => prepare(renderer, thing, camera, target, scene as THREE.Scene)));
}
