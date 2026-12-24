import * as THREE from "three";

/** Longer than this nobody waits. The first picture then makes what is still missing, and the page stands still meanwhile. */
const LONGEST_MS = 20_000;
/** What is drawn by itself, seen by a camera of its own. The lights belong to it, because every program counts them. */
const ALONE = 2;

const nextFrame = () => new Promise<void>((done) => setTimeout(() => requestAnimationFrame(() => done())));

/**
 * Has every program for a scene made before anything is drawn with one. On a first visit that takes seconds, and
 * a picture that needs a program waits for it with the whole page. Here the browser makes them side by side, and
 * the page can be used meanwhile.
 */
export async function prepare(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): Promise<void> {
  const made = renderer.compileAsync(scene, camera);
  // Otherwise the browser would only begin with them once it is asked for something else.
  renderer.getContext().flush();
  await Promise.race([made, new Promise((done) => setTimeout(done, LONGEST_MS))]);
}

/**
 * Draws things one by one, each in a frame of its own and on a single point of the screen. Even a finished program
 * costs a Mac up to 0.1 s when something is drawn with it for the first time, and a picture of the whole jar would
 * pay for all of them at once.
 */
export async function drawOnce(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, things: readonly THREE.Object3D[]): Promise<void> {
  const alone = new THREE.PerspectiveCamera();
  const known = new Set<string>();
  for (const thing of things) {
    const { material, isInstancedMesh } = thing as Partial<THREE.InstancedMesh>;
    if (!material || Array.isArray(material)) continue;
    // Those that are drawn in the same way are drawn with the same program.
    const { map } = material as THREE.MeshStandardMaterial;
    const kind = [material.type, material.customProgramCacheKey(), !!map, material.side, material.transparent, isInstancedMesh].join();
    if (known.has(kind)) continue;
    known.add(kind);
    await nextFrame();
    const lights: THREE.Object3D[] = [];
    scene.traverse((one) => void ((one as THREE.Light).isLight && lights.push(one)));
    const hidden: THREE.Object3D[] = [];
    for (let one: THREE.Object3D | null = thing; one; one = one.parent) if (!one.visible) hidden.push(one);
    const { frustumCulled } = thing;
    const { autoUpdate } = renderer.shadowMap;
    alone.copy(camera);
    alone.layers.set(ALONE);
    for (const one of [thing, ...lights]) one.layers.enable(ALONE);
    for (const one of hidden) one.visible = true;
    thing.frustumCulled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setScissor(0, 0, 1, 1);
    renderer.setScissorTest(true);
    renderer.render(scene, alone);
    renderer.setScissorTest(false);
    renderer.shadowMap.autoUpdate = autoUpdate;
    thing.frustumCulled = frustumCulled;
    for (const one of hidden) one.visible = false;
    for (const one of [thing, ...lights]) one.layers.disable(ALONE);
  }
}

/** Everything in a scene that would be drawn now. */
export function drawn(scene: THREE.Scene): THREE.Object3D[] {
  const all: THREE.Object3D[] = [];
  scene.traverseVisible((one) => void ((one as THREE.Mesh).material && all.push(one)));
  return all;
}
