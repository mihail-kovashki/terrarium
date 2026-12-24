import * as THREE from "three";

/** How a picture is taken. */
export interface Shot {
  camera: THREE.PerspectiveCamera;
  /** The part of the window that is in the picture, in pixels. */
  frame: { x: number; y: number; width: number; height: number };
  window: { width: number; height: number };
  /** The point that is sharp. */
  focus: THREE.Vector3;
  /** How wide the lens is open, in units of the jar. At 0 everything is sharp. */
  aperture: number;
}

/** The picture is made of this many, each seen through another part of the lens. */
export const SAMPLES = 96;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** A large picture is made in strips of about this many pixels, because all of it at once is more than a phone can hold. */
const STRIP = 1_500_000;

/** Where each strip of a picture begins and how high it is, in rows from the top. */
export function strips(width: number, height: number, most = STRIP): { top: number; rows: number }[] {
  const rows = Math.max(Math.floor(most / width), 1);
  return Array.from({ length: Math.ceil(height / rows) }, (_, i) => ({ top: i * rows, rows: Math.min(rows, height - i * rows) }));
}

/**
 * Makes pictures with a soft background the way a lens does: the jar is drawn
 * again and again from slightly different places, all aimed at the same sharp
 * plane, and the average is shown. That is slow for a film and fine for a jar
 * that stands still. It also smooths every edge.
 */
export function createPhoto(renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const make = (samples: number) => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples });
    target.texture.colorSpace = THREE.SRGBColorSpace;
    // Makes three.js finish colours for this picture as it does for the screen, which the glass relies on.
    Object.assign(target, { isXRRenderTarget: true });
    return target;
  };
  const one = make(4);
  // No iPhone can add up in numbers this fine. Coarser ones do as well there, with a little grain so that their rounding evens out.
  const fine = renderer.extensions.has("EXT_float_blend");
  const sum = new THREE.WebGLRenderTarget(1, 1, { type: fine ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false });
  const result = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(quad);
  const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fragment: string, blending: THREE.Blending, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: "varying vec2 at;\nvoid main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `varying vec2 at;\n${fragment}`,
      blending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  // Light adds up as light and not as the numbers of a picture, so that bright points stay bright when they blur.
  const add = pass(
    `uniform sampler2D picture;
    uniform float grain;
    uniform float turn;
    void main() {
      float chance = fract(sin(dot(gl_FragCoord.xy + turn * 7.31, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(pow(max(texture2D(picture, at).rgb, 0.0), vec3(2.2)) * (1.0 + grain * chance), 1.0);
    }`,
    THREE.CustomBlending,
    { picture: { value: one.texture }, grain: { value: fine ? 0 : 0.1 }, turn: { value: 0 } },
  );
  Object.assign(add, { blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const show = pass(
    "uniform sampler2D light;\nvoid main() { vec4 all = texture2D(light, at); gl_FragColor = vec4(pow(all.rgb / max(all.a, 1.0), vec3(1.0 / 2.2)), 1.0); }",
    THREE.NoBlending,
    { light: { value: sum.texture } },
  );
  const draw = (material: THREE.Material, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(flat, flatCamera);
  };

  const camera = new THREE.PerspectiveCamera();
  const part = new THREE.Vector4();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const depth = new THREE.Vector3();
  let taken = 0;

  /** Points the camera for one of the pictures that make up the whole. */
  const aim = ({ camera: from, frame, window, focus, aperture }: Shot, sample: number, all: number, width: number, height: number) => {
    camera.copy(from);
    camera.aspect = window.width / window.height;
    // The picture may have been moved up or down on the page.
    const raised = from.view?.enabled ? from.view.offsetY : 0;
    camera.setViewOffset(window.width, window.height, frame.x, frame.y + raised, frame.width, frame.height);
    // The sky is drawn flat on the screen, and has no other way to know.
    part.set(frame.x / window.width, 1 - (frame.y + raised + frame.height) / window.height, frame.width / window.width, frame.height / window.height);
    camera.userData.part = part;
    from.updateMatrixWorld();
    const away = -depth.copy(focus).applyMatrix4(from.matrixWorldInverse).z;
    const far = Math.max(away, 0.1);
    const reach = Math.sqrt((sample + 0.5) / all) * aperture;
    const [x, y] = [Math.cos(sample * GOLDEN) * reach, Math.sin(sample * GOLDEN) * reach];
    right.setFromMatrixColumn(from.matrixWorld, 0);
    up.setFromMatrixColumn(from.matrixWorld, 1);
    camera.position.addScaledVector(right, x).addScaledVector(up, y);
    const lens = camera.projectionMatrix.elements;
    // Whatever is as far away as the focus stays where it was. The rest is less than a pixel, for smooth edges.
    lens[8]! -= (lens[0]! * x) / far + (((sample * 0.7548776662) % 1) - 0.5) * (2 / width);
    lens[9]! -= (lens[5]! * y) / far + (((sample * 0.5698402909) % 1) - 0.5) * (2 / height);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  };

  const expose = (shot: Shot, width: number, height: number, count: number, all = SAMPLES, { top, rows } = { top: 0, rows: height }) => {
    if (one.width !== width || one.height !== rows) {
      for (const target of [one, sum]) target.setSize(width, rows);
      taken = 0;
    }
    // The whole picture is drawn, and what lies beyond the strip is cut off, because the backdrop fills whatever is drawn.
    one.viewport.set(0, top + rows - height, width, height);
    const clear = renderer.autoClear;
    if (taken === 0) {
      renderer.setRenderTarget(sum);
      const [color, alpha] = [renderer.getClearColor(new THREE.Color()), renderer.getClearAlpha()];
      renderer.setClearColor(0, 0);
      renderer.clear();
      renderer.setClearColor(color, alpha);
    }
    const { autoUpdate } = renderer.shadowMap;
    for (let i = 0; i < count && taken < all; i++, taken++) {
      aim(shot, taken, all, width, height);
      renderer.autoClear = true;
      renderer.setRenderTarget(one);
      renderer.render(scene, camera);
      // The light is the same through every part of the lens.
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = false;
      add.uniforms.turn!.value = taken;
      draw(add, sum);
    }
    renderer.shadowMap.autoUpdate = autoUpdate;
    renderer.autoClear = clear;
  };

  return {
    /** Something changed, so the picture begins again. */
    restart: () => void (taken = 0),
    get done() {
      return taken >= SAMPLES;
    },
    /** Shows the picture on the screen as far as it is, a few steps finer each time. */
    preview(shot: Shot, count: number) {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      expose(shot, size.x, size.y, count);
      draw(show, null);
    },
    /** Takes the whole picture at once, as large as asked for. For a film, fewer samples will do. */
    take(shot: Shot, width: number, height: number, samples = SAMPLES): ImageData {
      const image = new ImageData(width, height);
      for (const strip of strips(width, height)) {
        const { top, rows } = strip;
        taken = 0;
        expose(shot, width, height, samples, samples, strip);
        result.setSize(width, rows);
        draw(show, result);
        const pixels = new Uint8ClampedArray(width * rows * 4);
        renderer.readRenderTargetPixels(result, 0, 0, width, rows, pixels);
        // The graphics card counts rows from the bottom.
        for (let row = 0; row < rows; row++) {
          image.data.set(pixels.subarray((rows - 1 - row) * width * 4, (rows - row) * width * 4), (top + row) * width * 4);
        }
      }
      renderer.setRenderTarget(null);
      taken = 0;
      return image;
    },
    /** Gives back the memory once no more pictures are taken. */
    rest() {
      for (const target of [one, sum, result]) target.dispose();
      for (const target of [one, sum, result]) target.setSize(1, 1);
      taken = 0;
    },
  };
}

export type Photo = ReturnType<typeof createPhoto>;
