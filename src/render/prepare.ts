import * as THREE from "three";

/** Longer than this nobody waits. The first picture then makes what is still missing, and the page stands still meanwhile. */
const LONGEST_MS = 20_000;
/** What is drawn by itself is seen by a camera of its own. The lights always belong to it too, because every program counts them. */
const ALONE = 2;

const POINT = new THREE.Vector4(0, 0, 1, 1);

/** How often the browser is asked whether it is done. */
const POLL_MS = 10;

/** three.js has this, and its types don't. */
type Program = THREE.WebGLProgram & { isReady(): boolean };

const pause = (milliseconds: number) => new Promise<void>((done) => setTimeout(done, milliseconds));

/** Resolves once the graphics card has done everything it was asked for, without holding up the page. */
export async function caughtUp(renderer: THREE.WebGLRenderer): Promise<void> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) return;
  gl.flush();
  const until = performance.now() + LONGEST_MS;
  // Asked in every turn, the browser would never get to answer.
  while (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() < until) await pause(4);
  gl.deleteSync(sync);
}

/** Has something done with another target than the screen, or with the screen if there is none. */
function into<T>(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, run: () => T): T {
  const current = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const result = run();
  renderer.setRenderTarget(current);
  return result;
}

/**
 * Has every program for a scene, or for things that are to come into it, made before anything is drawn with one,
 * for the screen or for a picture. On a
 * first visit that takes seconds, and whatever needs a program waits for it with the whole page. Here the
 * browser makes them side by side, and the page can be used meanwhile.
 */
export async function prepare(renderer: THREE.WebGLRenderer, things: THREE.Object3D, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null = null, scene = things as THREE.Scene): Promise<void> {
  into(renderer, target, () => renderer.compile(things, camera, scene));
  // Otherwise the browser would only begin with them once it is asked for something else.
  renderer.getContext().flush();
  // `compileAsync` would ask each material for its program, and when the jar is drawn meanwhile, that is another one again.
  const coming = ((renderer.info.programs ?? []) as Program[]).filter((program) => !program.isReady());
  const until = performance.now() + LONGEST_MS;
  while (!coming.every((program) => program.isReady()) && performance.now() < until) await pause(POLL_MS);
}

/**
 * Draws one of each kind of these things by itself, on a single point of the screen or of a picture. Even a
 * finished program costs a Mac up to 0.3 s when something is drawn with it for the first time, and a picture of
 * the whole jar would pay for all of them at once. What is `known` has been drawn before.
 */
export async function drawOnce(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, things: readonly THREE.Object3D[], target: THREE.WebGLRenderTarget | null = null, known = new Set<string>()): Promise<void> {
  const alone = new THREE.PerspectiveCamera();
  scene.traverse((one) => void ((one as THREE.Light).isLight && one.layers.enable(ALONE)));
  for (const thing of things) {
    const { material, isInstancedMesh } = thing as Partial<THREE.InstancedMesh>;
    if (!material || Array.isArray(material)) continue;
    // Those that are drawn in the same way are drawn with the same program.
    const { map } = material as THREE.MeshStandardMaterial;
    const kind = [material.type, material.customProgramCacheKey(), !!map, material.side, material.transparent, isInstancedMesh].join();
    if (known.has(kind)) continue;
    known.add(kind);
    const hidden: THREE.Object3D[] = [];
    for (let one: THREE.Object3D | null = thing; one; one = one.parent) if (!one.visible) hidden.push(one);
    const { frustumCulled, onBeforeRender } = thing;
    const { autoUpdate } = renderer.shadowMap;
    alone.copy(camera);
    alone.layers.set(ALONE);
    thing.layers.enable(ALONE);
    for (const one of hidden) one.visible = true;
    thing.frustumCulled = false;
    // Water would draw what it mirrors.
    if ("getRenderTarget" in thing) thing.onBeforeRender = () => {};
    renderer.shadowMap.autoUpdate = false;
    into(renderer, target, () => {
      renderer.state.setScissorTest(true);
      renderer.state.scissor(POINT);
      renderer.render(scene, alone);
    });
    renderer.shadowMap.autoUpdate = autoUpdate;
    Object.assign(thing, { frustumCulled, onBeforeRender });
    for (const one of hidden) one.visible = false;
    thing.layers.disable(ALONE);
    await caughtUp(renderer);
  }
}

/** Everything in a scene that would be drawn now. */
export function seenIn(scene: THREE.Object3D): THREE.Object3D[] {
  const all: THREE.Object3D[] = [];
  scene.traverseVisible((one) => void ((one as THREE.Mesh).material && all.push(one)));
  return all;
}
