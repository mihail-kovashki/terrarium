import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

/** The mirrored picture is this much smaller than the screen each way. Water is never quite still, so it doesn't show. */
const SMALLER = 2;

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

  const draw = reflector.onBeforeRender;
  reflector.onBeforeRender = function (renderer, ...rest) {
    renderer.getDrawingBufferSize(size).divideScalar(SMALLER).floor();
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    const shown = hidden.filter(({ visible }) => visible);
    for (const thing of shown) thing.visible = false;
    draw.call(this, renderer, ...rest);
    for (const thing of shown) thing.visible = true;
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
