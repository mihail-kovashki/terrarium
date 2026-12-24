import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { drawOnce, prepare, seenIn } from "./prepare";

export type Cutout = ReturnType<typeof createCutout>;

/** Takes pictures of a scene by itself, with nothing behind it, on the renderer of the game. */
export function createCutout(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  // Colours are finished as for the screen, which the glass relies on.
  Object.assign(target, { isXRRenderTarget: true });
  const result = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const flat = new THREE.Scene();
  const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // What is half clear has been mixed with black, which is taken out again here.
  const copy = new THREE.ShaderMaterial({
    uniforms: { picture: { value: target.texture } },
    vertexShader: "varying vec2 at;\nvoid main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D picture;\nvarying vec2 at;\nvoid main() { vec4 c = texture2D(picture, at); gl_FragColor = vec4(c.rgb / max(c.a, 0.001), c.a); }",
    blending: THREE.NoBlending,
    depthTest: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copy);
  quad.frustumCulled = false;
  flat.add(quad);
  /** The kinds of things that were drawn before, for the picture itself and for what water mirrors. */
  const drawn = [new Set<string>(), new Set<string>()];

  return {
    /**
     * Lets the browser prepare the shaders in the background, for the colours of these pictures. Water draws the jar
     * once more for what it mirrors, and that takes shaders of its own. It stops when the picture is no longer `wanted`.
     */
    async prepare(scene: THREE.Scene, camera: THREE.PerspectiveCamera, wanted: () => boolean): Promise<void> {
      const targets = [target];
      scene.traverseVisible((one) => void (one instanceof Reflector && targets.push(one.getRenderTarget())));
      await Promise.all([...targets.map((into) => prepare(renderer, scene, camera, into)), prepare(renderer, flat, flatCamera, result)]);
      const things = seenIn(scene);
      for (const [i, into] of targets.entries()) {
        for (const thing of things) {
          if (!wanted()) return;
          await drawOnce(renderer, scene, camera, [thing], into, drawn[Math.min(i, 1)]);
        }
      }
    },
    /** The scene is drawn before this returns and may be cleared at once. The pixels come later, if they are still `wanted`. */
    async take(scene: THREE.Scene, camera: THREE.Camera, width: number, height: number, wanted: () => boolean): Promise<HTMLCanvasElement | undefined> {
      target.setSize(width, height);
      result.setSize(width, height);
      const color = renderer.getClearColor(new THREE.Color());
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(result);
      renderer.render(flat, flatCamera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(color, alpha);
      const pixels = new Uint8ClampedArray(width * height * 4);
      await renderer.readRenderTargetPixelsAsync(result, 0, 0, width, height, pixels);
      if (!wanted()) return undefined;

      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      const image = new ImageData(width, height);
      for (let row = 0; row < height; row++) {
        image.data.set(pixels.subarray((height - 1 - row) * width * 4, (height - row) * width * 4), row * width * 4);
      }
      canvas.getContext("2d")!.putImageData(image, 0, 0);
      return canvas;
    },
    rest(): void {
      target.dispose();
      result.dispose();
      quad.geometry.dispose();
      copy.dispose();
    },
  };
}
