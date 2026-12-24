import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { Vessel } from "../sim/vessel";

/** Points of the picture for each unit across. */
const FINE = 76;
/** The shade is darkest close to a thing, and spreads out faintly from there. */
const CLOSE = 0.032;
const WIDE = 0.13;
/** Things that take part, seen by a camera of their own. */
const LAYER = 1;

/** Until there is a jar to look at, nothing is shaded. */
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1);
NONE.needsUpdate = true;

/** What the ground's material needs to darken itself under things. */
export const SHADE = {
  shadeClose: { value: NONE as THREE.Texture },
  shadeWide: { value: NONE as THREE.Texture },
  shadeMatrix: { value: new THREE.Matrix4() },
};

/**
 * How much shade there is at a point, from 0 to 1. It is deepest where things
 * meet the ground, and fades both above that and under a leaf that is high up.
 */
export const SHADE_AT = /* glsl */ `
  uniform sampler2D shadeClose;
  uniform sampler2D shadeWide;
  uniform mat4 shadeMatrix;
  float shadeFrom(vec2 above, float height) {
    float gap = above.g / max(above.r, 0.001) - height;
    return above.r * exp(gap > 0.0 ? -4.0 * gap : 11.0 * gap);
  }
  float shadeAt(vec3 point) {
    vec2 at = (shadeMatrix * vec4(point, 1.0)).xy * 0.5 + 0.5;
    return 0.6 * shadeFrom(texture2D(shadeClose, at).rg, point.y) + 0.4 * shadeFrom(texture2D(shadeWide, at).rg, point.y);
  }
`;

/** Remembers what is shaded now, for a picture of something else in between, and returns what brings it back. */
export function keepShade(): () => void {
  const [close, wide, matrix] = [SHADE.shadeClose.value, SHADE.shadeWide.value, SHADE.shadeMatrix.value.clone()];
  return () => {
    [SHADE.shadeClose.value, SHADE.shadeWide.value] = [close, wide];
    SHADE.shadeMatrix.value.copy(matrix);
  };
}

/** Darkens the foot of whatever is drawn with this material. */
export function shadeFoot<M extends THREE.Material>(material: M): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.customProgramCacheKey = () => `shaded foot ${key.call(material)}`;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, SHADE);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 shadedPoint;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nshadedPoint = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `varying vec3 shadedPoint;\n${SHADE_AT}\nvoid main() {`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.55 * shadeAt(shadedPoint);");
  };
  return material;
}

export const castShade = (object: THREE.Object3D): void => object.layers.enable(LAYER);

/**
 * The soft shade where things meet the ground, which no light in the scene can
 * give. The things are looked at from below, and what is seen is blurred.
 */
export function createShade(renderer: THREE.WebGLRenderer, scene: THREE.Scene, vessel: Vessel): { update(): void; dispose(): void } {
  const reach = Math.max(vessel.half.x, vessel.half.z) * 1.1;
  const size = Math.round(FINE * 2 * reach);
  const target = () =>
    new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: true });
  const [close, wide, between] = [target(), target(), target()];
  const camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0, vessel.rim);
  camera.up.set(0, 0, 1);
  camera.lookAt(0, 1, 0);
  camera.layers.set(LAYER);
  camera.updateMatrixWorld();
  const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  SHADE.shadeMatrix.value.copy(matrix);

  const height = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying float up;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        up = at.y;
        gl_Position = projectionMatrix * viewMatrix * at;
      }`,
    fragmentShader: "varying float up;\nvoid main() { gl_FragColor = vec4(1.0, up, 0.0, 1.0); }",
  });
  const blur = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { from: { value: null }, step: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 at;\nvoid main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D from;
      uniform vec2 step;
      varying vec2 at;
      void main() {
        vec4 sum = vec4(0.0);
        float all = 0.0;
        for (int i = -6; i <= 6; i++) {
          float weight = exp(-float(i * i) / 12.0);
          sum += weight * texture2D(from, at + float(i) * step);
          all += weight;
        }
        gl_FragColor = sum / all;
      }`,
  });
  const quad = new FullScreenQuad(blur);
  const pass = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, x: number, y: number) => {
    blur.uniforms.from!.value = from.texture;
    blur.uniforms.step!.value.set(x, y);
    renderer.setRenderTarget(to);
    quad.render(renderer);
  };
  const spread = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, width: number) => {
    const apart = width / 2.45 / (2 * reach);
    pass(from, between, apart, 0);
    pass(between, to, 0, apart);
  };

  const clear = new THREE.Color();
  return {
    update() {
      const { background, overrideMaterial } = scene;
      const { autoUpdate } = renderer.shadowMap;
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      scene.background = null;
      scene.overrideMaterial = height;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(close);
      renderer.clear();
      renderer.render(scene, camera);
      scene.background = background;
      scene.overrideMaterial = overrideMaterial;
      renderer.shadowMap.autoUpdate = autoUpdate;
      spread(close, close, CLOSE);
      spread(close, wide, WIDE);
      renderer.setRenderTarget(null);
      renderer.setClearColor(clear, alpha);
      SHADE.shadeClose.value = close.texture;
      SHADE.shadeWide.value = wide.texture;
      SHADE.shadeMatrix.value.copy(matrix);
    },
    dispose() {
      for (const one of [close, wide, between]) one.dispose();
      for (const one of [height, blur, quad]) one.dispose();
    },
  };
}
