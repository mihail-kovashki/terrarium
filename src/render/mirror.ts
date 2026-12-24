import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { drawOnce, prepare, seenIn } from "./prepare";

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
/** Leaves in the wind reach this far out of the place they were made for. */
const SWAYS = 0.08;
/** How long the reflection takes to appear once it can be drawn. */
const APPEARS_MS = 900;
/** One that is there this soon has been made on an earlier visit, and shows at once. */
const AT_ONCE_MS = 250;

/** Whether something is part of something else, or that itself. */
const holds = (whole: THREE.Object3D, part: THREE.Object3D | null): boolean => part !== null && (part === whole || holds(whole, part.parent));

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
  /** How far everything for the reflection is: not asked for, on its way, or there since then. */
  let since: number | "coming" | undefined;

  const get = async (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
    since = "coming";
    const asked = performance.now();
    // Not from here, because this is in the middle of a picture.
    await new Promise((done) => setTimeout(done));
    await prepare(renderer, scene, camera, target);
    await drawOnce(renderer, scene, camera, seenIn(scene).filter((thing) => thing !== reflector && !hidden.some((one) => holds(one, thing))), target);
    const now = performance.now();
    since = now - asked < AT_ONCE_MS ? -Infinity : now;
    drawn = -Infinity;
  };
  /** Whether the reflection can be drawn without a halt. */
  const ready = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): boolean => {
    if (!patient) return true;
    if (since === undefined) void get(renderer, scene, camera as THREE.PerspectiveCamera);
    if (typeof since !== "number") return false;
    shown.value = Math.min((performance.now() - since) / APPEARS_MS, 1);
    return true;
  };

  let wet: readonly THREE.Vector3[] = [];
  const at = new THREE.Vector4();
  const seen = new THREE.Matrix4();
  /** The part of the mirrored picture that places take up, as left, right, low and high from 0 to 1. A mirror swaps left and right. */
  const around = (places: readonly Pick<THREE.Vector3, "x" | "y" | "z">[]): [number, number, number, number] => {
    let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { x, y, z } of places) {
      at.set(x, y, z, 1).applyMatrix4(seen);
      // Beside or behind the camera, a place has no point on the screen that says anything.
      if (at.w < 0.05) return [0, 1, 0, 1];
      const [across, up] = [0.5 - at.x / at.w / 2, 0.5 + at.y / at.w / 2];
      [left, right, low, high] = [Math.min(left, across), Math.max(right, across), Math.min(low, up), Math.max(high, up)];
    }
    return [left, right, low, high];
  };
  /** The part that the water shows. */
  let shows = around([]);
  /** Keeps the drawing to what the water shows, and says whether there is anything. */
  const narrow = (camera: THREE.Camera): boolean => {
    seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const [left, right, low, high] = around(wet);
    shows = [Math.max(left - BESIDE, 0), Math.min(right + BESIDE, 1), Math.max(low - BESIDE, 0), Math.min(high + BESIDE, 1)];
    const { width, height } = target;
    const [x, y] = [Math.floor(shows[0] * width), Math.floor(shows[2] * height)];
    target.scissor.set(x, y, Math.ceil(shows[1] * width) - x, Math.ceil(shows[3] * height) - y);
    target.scissorTest = true;
    return target.scissor.z > 0 && target.scissor.w > 0;
  };

  /**
   * What can't be seen in the water: whatever is under it, and whatever is mirrored beside it. Only what keeps its
   * box up to date can be left out for that.
   */
  const unseen = (scene: THREE.Object3D): THREE.Object3D[] => {
    const out: THREE.Object3D[] = [];
    const level = reflector.position.y;
    scene.traverseVisible((thing) => {
      const { geometry } = thing as Partial<THREE.Mesh>;
      if (!geometry?.boundingBox || thing instanceof THREE.InstancedMesh) return;
      const { min, max } = box.copy(geometry.boundingBox).applyMatrix4(thing.matrixWorld).expandByScalar(SWAYS);
      if (max.y - SWAYS < level) return void out.push(thing);
      // Its picture hangs upside down below the water.
      const corners = [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => ({ x, y: 2 * level - y, z }))));
      const [left, right, low, high] = around(corners);
      if (right < shows[0] || left > shows[1] || high < shows[2] || low > shows[3]) out.push(thing);
    });
    return out;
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
    if (!narrow(camera)) {
      drawn = -Infinity;
      return;
    }
    const left = [...hidden.filter(({ visible }) => visible), ...unseen(scene)];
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
