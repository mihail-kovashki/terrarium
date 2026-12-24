import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { landscapeOf, waterOf, type Landscape } from "../landscape";
import { plantsIn, rocksIn } from "../sim/items";
import { soilHeight } from "../sim/soil";
import type { JarState } from "../sim/state";
import { standingWater, waterRange } from "../sim/water";
import { createAir } from "./air";
import { createCarpetView } from "./carpet";
import { createCutout } from "./cutout";
import { atHour, type Daylight } from "./daylight";
import { dewUniforms } from "./dew";
import { createFireflies } from "./fireflies";
import { createGlass, setRain, stepRain } from "./glass";
import { ItemsView } from "./items";
import { measure, type Measured } from "./measure";
import { createLamps } from "./lamps";
import { createNightGlow, thingsIn } from "./nightGlow";
import { setMoonlight } from "./moonlight";
import { createPlankton, PLANKTON } from "./plankton";
import { createScatterView } from "./scatter";
import { dressItems, setItemsWater } from "./shape";
import { grassOf } from "./groundShader";
import { createSoilView } from "./soil";
import { createStage, type Stage } from "./stage";

/** Pixels to a unit of ten centimetres, the same for every vessel, so that they stand on a shelf at their real sizes. */
export const SCALE = 190;
/** Room around the vessel, in units. */
export const SIDE = 0.4;
const ABOVE = 0.2;
export const BELOW = 0.22;
/** Far away with a long lens, as things on a shelf are seen. */
export const AWAY = 16;
/** Milliseconds of work before the page gets a turn. */
const WORK = 8;

/** How somebody looks at a jar who wants to draw it: from a side of their choice, without the glass, and perhaps at one plant alone. */
export interface Study {
  azimuth: number;
  polar: number;
  /** Only what stands in the jar, with neither ground nor water. The picture then fits closely around it. */
  alone?: boolean;
  /** The picture gets as large as fits into this many pixels, whatever the scale. */
  fit: readonly [width: number, height: number];
  /** Called with the scene as it is drawn. Water that covers all the ground is left out of it, and `sea` says how high it stands. */
  measured(what: Measured, camera: THREE.PerspectiveCamera, sea?: number): void;
}

/** Something that glows in a picture: where it is, from 0 to 1 across and down, and how. */
export interface Glow {
  x: number;
  y: number;
  /** As in a style sheet. Fireflies all have the same. */
  color: string;
  strength: number;
}
/** A jar in the light of an hour, with what glows in it. */
export interface LitPicture {
  picture: HTMLCanvasElement;
  lamps: Glow[];
  /** Fireflies are not in the picture, so that they can come and go. */
  flies: Glow[];
}

/**
 * Draws whole jars by themselves, with nothing behind them. It uses the same
 * renderer as the game and dresses everything that jars share, such as the
 * snow on things. The game has to be dressed again afterwards.
 */
export function createPortraits(renderer: THREE.WebGLRenderer) {
  let stage: Stage | undefined;
  const cutout = createCutout(renderer);
  /** Whether the room around the last jar was that of another hour. */
  let tinted = false;

  const portraits = {
    /**
     * Every model in the jar has to be loaded before, and its glass. A full jar
     * is a lot of work, so the page gets a turn again and again. Once `wanted`
     * says no, it touches nothing that jars share any more and gives nothing.
     * `look` is its landscape in another light.
     */
    async draw(state: JarState, wanted: () => boolean, scale = SCALE, look: Landscape = landscapeOf(state.landscape), study?: Study): Promise<HTMLCanvasElement | undefined> {
      return (await portraits.lit(state, wanted, scale, look, undefined, study))?.picture;
    },
    /** The same, and with a `day` it also has the room, the lamps and the fireflies of that hour. */
    async lit(state: JarState, wanted: () => boolean, scale: number, plain: Landscape, day?: Daylight, study?: Study): Promise<LitPicture | undefined> {
      const look = day?.look ?? plain;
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
      if (day || tinted) stage.light(day ?? { ...atHour(look, 12), look });
      else stage.dress(look);
      tinted = !!day;
      // A landscape that is dark at any hour was made to look right as it is.
      const night = day && look !== plain ? day.night : 0;
      setMoonlight(night);
      // Its shadow would end at the edge of the picture. The shelf has one of its own.
      for (const part of stage.around) part.visible = false;

      soil = createSoilView(state.soil);
      soil.lay(state.layers, state.lines, state.furrows);
      soil.tread(state.trails, state.age);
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
      carpet.step(state.layers, items.lying.tops, soil.wornAt, false, state.trails.length > 0 ? grassOf(look.ground) : undefined);
      const lamps = createLamps();
      lamps.dress(look, night);
      items.group.updateMatrixWorld(true);
      lamps.follow(items.group, state);
      const plankton = night > 0 && plain.sea ? createPlankton() : undefined;
      if (plankton) {
        plankton.settle(state.soil, level, state.seed);
        plankton.glow(night, 2);
        parts.push(plankton.points);
      }
      const own = night > 0 && plain.night?.glow ? createNightGlow(plain.night.glow) : undefined;
      if (own) {
        own.settle({ soil: state.soil, water: level, seed: state.seed, things: thingsIn(state, items.group) });
        own.glow(night, 0);
        parts.push(own.points);
      }
      parts.push(soil.mesh, carpet.mesh, scatter.group, lamps.group, air.group, glass);
      scene.add(...parts);

      // With its cork or its wooden foot, and with what grows out of a low bowl.
      const { min, max } = new THREE.Box3().setFromObject(study?.alone ? items.group : glass);
      if (state.items.length > 0) max.y = Math.max(max.y, new THREE.Box3().setFromObject(items.group).max.y);
      const alone = study?.alone;
      const wide = alone ? Math.hypot(max.x - min.x, max.z - min.z) * 0.45 : study ? reachOf(vessel, study.azimuth) : Math.max(max.x, -min.x);
      // A drawing needs no room around it for shadows.
      const seenFromAbove = study ? 0.06 + Math.cos(study.polar) * (alone ? wide : reachOf(vessel, study.azimuth + Math.PI / 2)) : 0;
      const [side, above, below] = study ? [0.06, seenFromAbove, seenFromAbove] : [SIDE, ABOVE, BELOW];
      const [across, tall] = [2 * (wide + side), max.y - min.y + above + below];
      const large = study ? Math.min(study.fit[0] / across, study.fit[1] / tall) : scale;
      const [width, height] = [Math.round(across * large), Math.round(tall * large)];
      const middle = (max.y + above + min.y - below) / 2;
      const camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(tall / 2 / AWAY)), width / height, 2, 40);
      const target3 = alone ? new THREE.Vector3((min.x + max.x) / 2, middle, (min.z + max.z) / 2) : new THREE.Vector3(0, middle, 0);
      camera.position.setFromSphericalCoords(AWAY, study?.polar ?? 1.42, study?.azimuth ?? vessel.view.azimuth).add(target3);
      camera.lookAt(target3);

      camera.updateMatrixWorld();
      const seen = new THREE.Vector3();
      const glowAt = (at: THREE.Vector3, color: string, strength: number): Glow => {
        const { x, y } = seen.copy(at).project(camera);
        return { x: (x + 1) / 2, y: (1 - y) / 2, color, strength };
      };
      const lit = day ? lamps.lights.filter(({ intensity }) => intensity > 0).map(({ position, color, intensity }) => glowAt(position, `#${color.getHexString()}`, intensity)) : [];
      // Beside a lamp, nobody would see that the sea throws light too.
      if (lit.length === 0) for (const at of plankton?.middles() ?? []) lit.push(glowAt(at, PLANKTON, 0));
      if (lit.length === 0 && own) for (const at of own.middles()) lit.push(glowAt(at, own.color, 0));
      const flies = day && day.fireflies > 0 ? restingFlies(state, items).map((at) => glowAt(at, "", 1)) : [];

      if (study) {
        lamps.group.visible = false;
        // Its cork or its foot is drawn like the things in it. The glass itself is nothing but lines.
        const [back, front, trim] = glass.children;
        back!.visible = front!.visible = false;
        if (trim && study.alone) trim.visible = false;
        if (study.alone) soil.mesh.visible = air.group.visible = scatter.group.visible = carpet.mesh.visible = false;
        const sea = !study.alone && level !== undefined && level > waterRange(state.soil).high ? level : undefined;
        if (sea !== undefined) air.group.visible = false;
        scene.updateMatrixWorld();
        study.measured(measure(renderer, camera, [...(items.group.children as THREE.Mesh[]), ...(trim && !study.alone ? [trim as THREE.Mesh] : [])], study.alone ? undefined : soil.mesh, width, height), camera, sea);
      }
      await cutout.prepare(scene, camera, wanted);
      if (!wanted()) return void clear();
      // The dew is on the glass of the jar that is open, not on this one.
      const dew = dewUniforms.dewShown.value;
      dewUniforms.dewShown.value = 0;
      const taken = cutout.take(scene, camera, width, height, wanted);
      dewUniforms.dewShown.value = dew;
      clear();
      const picture = await taken;
      return picture && { picture, lamps: lit, flies };
    },
    rest(): void {
      cutout.rest();
      stage?.dispose();
      stage = undefined;
    },
  };
  return portraits;
}

/** How far a vessel with its base reaches to each side, seen from this angle. */
function reachOf({ core, outer, base, baseReach }: JarState["soil"]["vessel"], azimuth: number): number {
  const widest = Math.max(...outer.map(([radius]) => radius));
  return core.x * Math.abs(Math.cos(azimuth)) + core.z * Math.abs(Math.sin(azimuth)) + Math.max(widest, base ? (baseReach ?? widest + 0.2) : 0);
}

/** Where the fireflies of a jar rest in the middle of a flight. */
function restingFlies(state: JarState, items: ItemsView): THREE.Vector3[] {
  const flies = createFireflies(
    state.soil.vessel,
    state.seed,
    { topOf: (id, target) => items.topOf(id, target), heightAt: (x, z) => Math.max(soilHeight(state.soil, x, z), items.water ?? 0) },
    true,
  );
  flies.step(plantsIn(state), 1, 0);
  const { position, glow } = flies.points.geometry.attributes as { position: THREE.BufferAttribute; glow: THREE.BufferAttribute };
  flies.points.geometry.dispose();
  return Array.from({ length: glow.count }, (_, i) => i)
    .filter((i) => glow.getX(i) > 0)
    .map((i) => new THREE.Vector3().fromBufferAttribute(position, i));
}
