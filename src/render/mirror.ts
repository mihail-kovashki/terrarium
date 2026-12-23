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

export interface Mirror {
  /** It lies in its own x and y and faces z, so lay it flat to make it water. */
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  uniforms: { mirror: { value: THREE.Texture }; mirrorMatrix: { value: THREE.Matrix4 } };
  /** Glass and the like, which would only cost time in a reflection. */
  leaveOut(things: readonly THREE.Object3D[]): void;
}

/** A surface that knows what is above it. three.js draws the mirrored picture, and the material decides what to do with it. */
export function createMirror(): Mirror {
  const reflector = new Reflector(new THREE.BufferGeometry(), { clipBias: 0.002, multisample: 4 });
  const plain = reflector.material as THREE.ShaderMaterial;
  const target = reflector.getRenderTarget();
  const size = new THREE.Vector2();
  let hidden: readonly THREE.Object3D[] = [];
  const box = new THREE.Box3();
  const seenFrom = new THREE.Matrix4();
  const lens = new THREE.Matrix4();
  let drawn = -Infinity;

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
    const left = [...hidden.filter(({ visible }) => visible), ...sunken(scene)];
    for (const thing of left) thing.visible = false;
    draw.call(this, renderer, scene, camera, ...rest);
    for (const thing of left) thing.visible = true;
  };

  return {
    mesh: reflector as unknown as Mirror["mesh"],
    uniforms: {
      mirror: { value: target.texture },
      mirrorMatrix: { value: plain.uniforms.textureMatrix!.value as THREE.Matrix4 },
    },
    leaveOut(things) {
      hidden = things;
    },
  };
}
