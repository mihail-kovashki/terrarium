import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

/** The mirrored picture is this much smaller than the screen each way. Water is never quite still, so it doesn't show. */
const SMALLER = 2;
/**
 * The picture stays in place on the water, so an older one is hardly noticed.
 * While the camera turns every other frame gets a new one, and while it rests,
 * what moves above the water is mirrored about 20 times a second.
 */
const TURNING_MS = 24;
const RESTING_MS = 48;
/** Waves look a little beside their own place, by this part of the picture at most, with something to spare. */
const BESIDE = 0.015;
/** How long the reflection takes to appear once it can be drawn. */
const APPEARS_MS = 900;
/** One that is there this soon has been made on an earlier visit, and shows at once. */
const AT_ONCE_MS = 250;

/** three.js has this, and its types don't. */
type Program = THREE.WebGLProgram & { isReady(): boolean };

export interface Mirror {
  /** It lies in its own x and y and faces z, so lay it flat to make it water. */
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  uniforms: { mirror: { value: THREE.Texture }; mirrorMatrix: { value: THREE.Matrix4 }; mirrorShown: { value: number } };
  /** Glass and the like, which would only cost time in a reflection. */
  leaveOut(things: readonly THREE.Object3D[]): void;
  /** Where there is water, as places in the scene around all of it. Nothing else of the mirrored picture is seen. */
  cover(places: readonly THREE.Vector3[]): void;
}

/**
 * A surface that knows what is above it. three.js draws the mirrored picture, and the material decides what to do with it.
 * Everything needs a second set of shaders to be drawn into that picture, and Windows takes seconds over them. `patient`
 * has them made in the background, and the reflection appears when they are there. Without it, the first picture waits.
 */
export function createMirror(patient = false): Mirror {
  const reflector = new Reflector(new THREE.BufferGeometry(), { clipBias: 0.002, multisample: 4 });
  const plain = reflector.material as THREE.ShaderMaterial;
  const target = reflector.getRenderTarget();
  const size = new THREE.Vector2();
  let hidden: readonly THREE.Object3D[] = [];
  const box = new THREE.Box3();
  const seenFrom = new THREE.Matrix4();
  const lens = new THREE.Matrix4();
  let drawn = -Infinity;
  const shown = { value: patient ? 0 : 1 };
  /** What is still being made for the reflection, once that was asked for. */
  let coming: Program[] | undefined;
  let since: number | undefined;

  const prepare = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) => {
    const before = new Set(renderer.info.programs);
    const current = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(current);
    coming = ((renderer.info.programs ?? []) as Program[]).filter((program) => !before.has(program));
  };
  let asked: number | undefined;
  /** Whether the reflection can be drawn without a halt. */
  const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): boolean => {
    if (!patient) return true;
    if (asked === undefined) {
      asked = performance.now();
      // Not from here, because this is in the middle of a picture.
      window.setTimeout(() => prepare(renderer, scene, camera));
    }
    if (since === undefined) {
      if (!coming?.every((program) => program.isReady())) return false;
      const now = performance.now();
      since = now - asked < AT_ONCE_MS ? -Infinity : now;
    }
    shown.value = Math.min((performance.now() - since) / APPEARS_MS, 1);
    return true;
  };

  let wet: readonly THREE.Vector3[] = [];
  const at = new THREE.Vector4();
  const seen = new THREE.Matrix4();
  /** Keeps the drawing to the part of the picture that the water shows, and says whether there is any. */
  const narrow = (camera: THREE.Camera): boolean => {
    seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let [left, right, low, high] = [1, 0, 1, 0];
    for (const place of wet) {
      at.set(place.x, place.y, place.z, 1).applyMatrix4(seen);
      // Beside or behind the camera, a place has no point on the screen that says anything.
      if (at.w < 0.05) [left, right, low, high] = [0, 1, 0, 1];
      else {
        // A mirror swaps left and right.
        const [x, y] = [0.5 - at.x / at.w / 2, 0.5 + at.y / at.w / 2];
        [left, right, low, high] = [Math.min(left, x), Math.max(right, x), Math.min(low, y), Math.max(high, y)];
      }
    }
    const { width, height } = target;
    const [x, y] = [Math.floor(Math.max(left - BESIDE, 0) * width), Math.floor(Math.max(low - BESIDE, 0) * height)];
    target.scissor.set(x, y, Math.ceil(Math.min(right + BESIDE, 1) * width) - x, Math.ceil(Math.min(high + BESIDE, 1) * height) - y);
    target.scissorTest = true;
    return target.scissor.z > 0 && target.scissor.w > 0;
  };

  /** Under the water there is nothing to mirror. Only what keeps its box up to date can be left out for that. */
  const sunken = (scene: THREE.Object3D): THREE.Object3D[] => {
    const under: THREE.Object3D[] = [];
    const level = reflector.position.y;
    scene.traverseVisible((thing) => {
      const { geometry } = thing as Partial<THREE.Mesh>;
      if (geometry?.boundingBox && box.copy(geometry.boundingBox).applyMatrix4(thing.matrixWorld).max.y < level) under.push(thing);
    });
    return under;
  };

  const draw = reflector.onBeforeRender;
  reflector.onBeforeRender = function (renderer, scene, camera, ...rest) {
    if (!ready(renderer, scene, camera)) return;
    renderer.getDrawingBufferSize(size).divideScalar(SMALLER).floor();
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      drawn = -Infinity;
    }
    const still = seenFrom.equals(camera.matrixWorld) && lens.equals(camera.projectionMatrix);
    if (performance.now() - drawn < (still ? RESTING_MS : TURNING_MS)) return;
    drawn = performance.now();
    seenFrom.copy(camera.matrixWorld);
    lens.copy(camera.projectionMatrix);
    if (!narrow(camera)) return;
    const left = [...hidden.filter(({ visible }) => visible), ...sunken(scene)];
    for (const thing of left) thing.visible = false;
    draw.call(this, renderer, scene, camera, ...rest);
    for (const thing of left) thing.visible = true;
  };

  return {
    mesh: reflector as unknown as Mirror["mesh"],
    uniforms: {
      mirror: { value: target.texture },
      mirrorShown: shown,
      mirrorMatrix: { value: plain.uniforms.textureMatrix!.value as THREE.Matrix4 },
    },
    leaveOut(things) {
      hidden = things;
    },
    cover(places) {
      wet = places;
      drawn = -Infinity;
    },
  };
}
