import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { landscapeOf, waterOf, type Landscape } from "../landscape";
import { rocksIn } from "../sim/items";
import type { JarState } from "../sim/state";
import { standingWater } from "../sim/water";
import { createAir } from "./air";
import { createCarpetView } from "./carpet";
import { dewUniforms } from "./dew";
import { createGlass, setRain, stepRain } from "./glass";
import { ItemsView } from "./items";
import { createLamps } from "./lamps";
import { setMoonlight } from "./moonlight";
import { createScatterView } from "./scatter";
import { dressItems, setItemsWater } from "./shape";
import { createSoilView } from "./soil";
import { createStage, type Stage } from "./stage";

/** Pixels to a unit of ten centimetres, the same for every vessel, so that they stand on a shelf at their real sizes. */
export const SCALE = 190;
/** Room around the vessel, in units. */
const SIDE = 0.4;
const ABOVE = 0.2;
const BELOW = 0.22;
/** Far away with a long lens, as things on a shelf are seen. */
const AWAY = 16;
/** Milliseconds of work before the page gets a turn. */
const WORK = 8;

/**
 * Draws whole jars by themselves, with nothing behind them. It uses the same
 * renderer as the game and dresses everything that jars share, such as the
 * snow on things. The game has to be dressed again afterwards.
 */
export function createPortraits(renderer: THREE.WebGLRenderer) {
  let stage: Stage | undefined;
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

  return {
    /**
     * Every model in the jar has to be loaded before, and its glass. A full jar
     * is a lot of work, so the page gets a turn again and again. Once `wanted`
     * says no, it touches nothing that jars share any more and gives nothing.
     * `look` is its landscape in another light.
     */
    async draw(state: JarState, wanted: () => boolean, scale = SCALE, look: Landscape = landscapeOf(state.landscape)): Promise<HTMLCanvasElement | undefined> {
      const { vessel } = state.soil;
      const level = standingWater(state.soil, state.water, waterOf(look));
      const items = new ItemsView({ ...state, items: [] });
      items.water = level;
      const parts: THREE.Object3D[] = [items.group];
      let soil: ReturnType<typeof createSoilView> | undefined;
      const clear = () => {
        stage?.scene.remove(...parts);
        for (const part of parts) {
          part.traverse((one) => {
            if (one instanceof THREE.Mesh || one instanceof THREE.Points) (one.geometry as THREE.BufferGeometry).dispose();
            // Tufts and small stones keep their places on the graphics card, and water its reflection.
            if (one instanceof THREE.InstancedMesh || one instanceof Reflector) one.dispose();
          });
        }
        soil?.dispose();
      };

      let started = performance.now();
      /** Lets the page have its turn if it is time, and returns whether to go on. */
      const goOn = async () => {
        if (performance.now() - started < WORK) return true;
        await new Promise((done) => window.setTimeout(done));
        started = performance.now();
        return wanted();
      };
      for (let count = 1; count <= state.items.length; count++) {
        items.sync({ ...state, items: state.items.slice(0, count) });
        items.step(state.soil, 0.05);
        if (!(await goOn())) return void clear();
      }
      for (let i = 0; i < 200 && items.step(state.soil, 0.05); i++) if (!(await goOn())) return void clear();

      stage ??= createStage(renderer);
      const { scene } = stage;
      stage.dress(look);
      setMoonlight(0);
      // Its shadow would end at the edge of the picture. The shelf has one of its own.
      for (const part of stage.around) part.visible = false;

      soil = createSoilView(state.soil);
      soil.lay(state.layers, state.lines, state.furrows);
      soil.dress(look);
      soil.rakeAround(rocksIn(state));
      const air = createAir(state.soil);
      air.dress(look);
      dressItems(look, vessel);
      setRain(look.rain ?? 0);
      stepRain(7);
      air.setLevel(level);
      soil.setWater(level);
      setItemsWater(level);
      const glass = createGlass(vessel);
      air.leaveOut([glass]);
      const scatter = createScatterView();
      scatter.step(state.scatter, items.lying.tops);
      const carpet = createCarpetView(vessel);
      carpet.step(state.layers, items.lying.tops);
      const lamps = createLamps();
      lamps.dress(look);
      items.group.updateMatrixWorld(true);
      lamps.follow(items.group, state);
      parts.push(soil.mesh, carpet.mesh, scatter.group, lamps.group, air.group, glass);
      scene.add(...parts);

      // With its cork or its wooden foot, and with what grows out of a low bowl.
      const { min, max } = new THREE.Box3().setFromObject(glass);
      if (state.items.length > 0) max.y = Math.max(max.y, new THREE.Box3().setFromObject(items.group).max.y);
      const [across, tall] = [2 * (Math.max(max.x, -min.x) + SIDE), max.y - min.y + ABOVE + BELOW];
      const [width, height] = [Math.round(across * scale), Math.round(tall * scale)];
      const middle = (max.y + ABOVE + min.y - BELOW) / 2;
      const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(tall / 2 / AWAY)), width / height, 2, 40);
      const target3 = new THREE.Vector3(0, middle, 0);
      camera.position.setFromSphericalCoords(AWAY, 1.42, vessel.view.azimuth).add(target3);
      camera.lookAt(target3);

      target.setSize(width, height);
      result.setSize(width, height);
      // The browser prepares the shaders in the background, for the colours of this target.
      renderer.setRenderTarget(target);
      const ready = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await ready;
      if (!wanted()) return void clear();

      const color = renderer.getClearColor(new THREE.Color());
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      // The dew is on the glass of the jar that is open, not on this one.
      const dew = dewUniforms.dewShown.value;
      dewUniforms.dewShown.value = 0;
      renderer.render(scene, camera);
      dewUniforms.dewShown.value = dew;
      renderer.setRenderTarget(result);
      renderer.render(flat, flatCamera);
      renderer.setRenderTarget(null);
      renderer.setClearColor(color, alpha);
      clear();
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
      stage?.dispose();
      stage = undefined;
    },
  };
}
