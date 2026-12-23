import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { landscapeOf, waterOf } from "../landscape";
import { rocksIn } from "../sim/items";
import type { JarState } from "../sim/state";
import { standingWater } from "../sim/water";
import { createAir } from "./air";
import { createCarpetView } from "./carpet";
import { createGlass, setRain, stepRain } from "./glass";
import { ItemsView } from "./items";
import { createLamps } from "./lamps";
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
    /** Every model in the jar has to be loaded before, and its glass. */
    draw(state: JarState): HTMLCanvasElement {
      stage ??= createStage(renderer);
      const { scene } = stage;
      const { vessel } = state.soil;
      const look = landscapeOf(state.landscape);
      stage.dress(look);
      // Its shadow would end at the edge of the picture. The shelf has one of its own.
      for (const part of stage.around) part.visible = false;

      const soil = createSoilView(state.soil);
      soil.lay(state.layers, state.lines);
      soil.dress(look);
      soil.rakeAround(rocksIn(state));
      const items = new ItemsView(state);
      const air = createAir(state.soil);
      air.dress(look);
      dressItems(look, vessel);
      setRain(look.rain ?? 0);
      stepRain(7);
      const level = standingWater(state.soil, state.water, waterOf(look));
      items.water = level;
      air.setLevel(level);
      soil.setWater(level);
      setItemsWater(level);
      const glass = createGlass(vessel);
      air.leaveOut([glass]);
      for (let i = 0; i < 200 && items.step(state.soil, 0.05); i++);
      const scatter = createScatterView();
      scatter.step(state.scatter, items.lying.tops);
      const carpet = createCarpetView(vessel);
      carpet.step(state.layers, items.lying.tops);
      const lamps = createLamps();
      lamps.dress(look);
      items.group.updateMatrixWorld(true);
      lamps.follow(items.group, state);
      const parts = [soil.mesh, carpet.mesh, scatter.group, items.group, lamps.group, air.group, glass];
      scene.add(...parts);

      // With its cork or its wooden foot, and with what grows out of a low bowl.
      const { min, max } = new THREE.Box3().setFromObject(glass);
      if (state.items.length > 0) max.y = Math.max(max.y, new THREE.Box3().setFromObject(items.group).max.y);
      const [across, tall] = [2 * (Math.max(max.x, -min.x) + SIDE), max.y - min.y + ABOVE + BELOW];
      const [width, height] = [Math.round(across * SCALE), Math.round(tall * SCALE)];
      const middle = (max.y + ABOVE + min.y - BELOW) / 2;
      const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(tall / 2 / AWAY)), width / height, 2, 40);
      const target3 = new THREE.Vector3(0, middle, 0);
      camera.position.setFromSphericalCoords(AWAY, 1.42, vessel.view.azimuth).add(target3);
      camera.lookAt(target3);

      target.setSize(width, height);
      result.setSize(width, height);
      const color = renderer.getClearColor(new THREE.Color());
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0, 0);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(result);
      renderer.render(flat, flatCamera);
      const pixels = new Uint8ClampedArray(width * height * 4);
      renderer.readRenderTargetPixels(result, 0, 0, width, height, pixels);
      renderer.setRenderTarget(null);
      renderer.setClearColor(color, alpha);

      scene.remove(...parts);
      for (const part of parts) {
        part.traverse((one) => {
          if (one instanceof THREE.Mesh || one instanceof THREE.Points) (one.geometry as THREE.BufferGeometry).dispose();
          // Tufts and small stones keep their places on the graphics card, and water its reflection.
          if (one instanceof THREE.InstancedMesh || one instanceof Reflector) one.dispose();
        });
      }
      soil.dispose();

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

/** How old a jar is, by its oldest plant, in words. */
export function ageOf(state: JarState): string {
  const days = Math.floor(Math.max(0, ...state.items.map(({ age }) => age)) / 86_400_000);
  if (state.items.length === 0) return "still empty";
  return days === 0 ? "planted today" : days === 1 ? "one day old" : `${days} days old`;
}
