import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { View } from "../sim/state";
import { pullIn, type Vessel } from "../sim/vessel";
import { askCalm } from "./calm";
import { lerp, smooth } from "../sim/math";

/** How long it takes to move to another view, in seconds. */
const TRAVEL = 0.9;
/** The point it circles stays this far from the glass, above the first of these heights and below the rim. */
const MARGIN = 0.1;
const LOWEST = 0.3;
const BELOW_RIM = 0.4;
/** So many pixels stay free above the rim when the camera comes as close as it may on its own. */
const RIM_ROOM = 10;
/** For a picture, it may go this far outside the glass, below the ground and above the rim, and the camera this many times further away. */
const LOOSE = { out: 1.2, below: -0.6, above: 2.5, distance: 3 };

export interface OrbitCamera {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  view(): View;
  /** Travels to another view, in as many seconds. What is left out stays as it is. */
  travel(to: Partial<View>, seconds?: number): void;
  /** Goes to have a look at something. Until the player takes over, that is not where they want to stand. */
  visit(to: Partial<View>, seconds?: number): void;
  /** Where the jar should be seen from the next time: as now, or as before a visit. */
  home(): View;
  /** Stays where it is, on whatever way it was. */
  stay(): void;
  /** Turns and tilts by these angles, and zooms by a factor. */
  nudge(azimuth: number, polar: number, zoom: number): void;
  /** Takes the shape of the window. In one that is narrower than the vessel, it sees more from top to bottom instead. */
  fit(aspect: number): void;
  /** The part of the usual distance at which the vessel still just shows from side to side and up to its rim. */
  closest(): number;
  /** Moves the picture up by some pixels, to make room for a bar below. */
  raise(pixels: number): void;
  /** Ends the way up or down at once, for a picture that is taken now. */
  arrive(): void;
  /** Looks through a very long lens from far away, so that nothing gets smaller with distance and drawings can be measured. */
  flatten(flat: boolean): void;
  /** Circles the point it did before the picture was moved. */
  center(): void;
  /** Lets the player look past the jar and stand further off, for composing a picture. Afterwards it goes back to where it was. */
  loosen(free: boolean): void;
  /** Moves the camera on, and returns whether it moved. */
  step(seconds: number): boolean;
}

/** The angle a lens sees from top to bottom, in degrees. */
const LENS = { usual: 32, long: 4 } as const;
const FURTHER = Math.tan(THREE.MathUtils.degToRad(LENS.usual / 2)) / Math.tan(THREE.MathUtils.degToRad(LENS.long / 2));

/** The narrowest window in which the whole vessel shows in its usual view, as its width over its height. */
export function narrowestFor(vessel: Vessel): number {
  const tall = 2 * vessel.view.distance * Math.tan(THREE.MathUtils.degToRad(LENS.usual / 2));
  return (2 * vessel.half.x + 0.5) / tall;
}

/** A camera that circles a point in the vessel and never goes under the table. */
export function createOrbitCamera(
  canvas: HTMLCanvasElement,
  view: View,
  vessel: Vessel,
): OrbitCamera {
  const camera = new THREE.PerspectiveCamera(LENS.usual, 1, 0.04, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.6;
  controls.panSpeed = 0.8;
  controls.minDistance = 0.9;
  controls.maxDistance = 11;
  controls.minPolarAngle = 0.02;
  controls.maxPolarAngle = 1.52;

  /** How much further away the camera stands than it seems to. */
  let further = 1;
  const narrowest = narrowestFor(vessel);
  const fit = (aspect: number) => {
    const lens = THREE.MathUtils.degToRad((further === 1 ? LENS.usual : LENS.long) / 2);
    const wider = Math.max(narrowest / aspect, 1);
    camera.aspect = aspect;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(lens) * wider));
    camera.updateProjectionMatrix();
  };
  const show = ({ at, distance, polar, azimuth }: View) => {
    controls.target.set(at.x, at.y, at.z);
    camera.position.setFromSphericalCoords(distance * further, polar, azimuth).add(controls.target);
  };
  show(view);
  controls.update();

  const current = (): View => ({
    azimuth: controls.getAzimuthalAngle(),
    polar: controls.getPolarAngle(),
    distance: controls.getDistance() / further,
    at: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
  });

  let trip: { from: View; to: View; part: number; seconds: number } | undefined;
  const calm = askCalm();
  // The player's own hand always comes first.
  controls.addEventListener("start", () => void (trip = home = undefined));
  /** The view that a visit set out from. */
  let home: View | undefined;

  // While something else covers the page, the canvas has no size. A turn measured by that is no number at all, and would stay so.
  window.addEventListener("pointermove", (event) => void (canvas.clientHeight === 0 && event.stopPropagation()), { capture: true });

  /** Moves what the camera circles back into the jar, and the camera with it. */
  const shift = new THREE.Vector3();
  const usual = (vessel.stands ?? vessel.rim) - BELOW_RIM;
  /** A trip may lead higher than the player's hand goes, to a flower that stands out of a low bowl. */
  let highest = Math.max(usual, view.at.y);
  /** Where the player stood before composing a picture. */
  let before: View | undefined;
  const stayInside = () => {
    const { target } = controls;
    if (before) {
      const [x, z] = pullIn(vessel, target.x, target.z, vessel.innerRadius + LOOSE.out);
      shift.set(x, THREE.MathUtils.clamp(target.y, LOOSE.below, vessel.rim + LOOSE.above), z).sub(target);
      target.add(shift);
      camera.position.add(shift);
      return;
    }
    // From up there the way leads only down.
    if (!trip) highest = Math.max(usual, Math.min(highest, target.y));
    const [x, z] = pullIn(vessel, target.x, target.z, vessel.innerRadius - MARGIN);
    shift.set(
      x - target.x,
      THREE.MathUtils.clamp(target.y, LOWEST, highest) - target.y,
      z - target.z,
    );
    if (shift.lengthSq() < 1e-12) return;
    target.add(shift);
    camera.position.add(shift);
  };

  const room = { wanted: 0, given: 0 };
  /** Returns whether the picture is still on its way up or down. */
  const makeRoom = (seconds: number) => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const left = room.wanted - room.given;
    if (left === 0 && camera.view?.fullWidth === width && camera.view.fullHeight === height && camera.view.offsetY === room.given) return false;
    room.given = Math.abs(left) < 0.5 || calm.matches ? room.wanted : room.given + left * (1 - Math.exp(-9 * seconds));
    camera.setViewOffset(width, height, 0, room.given, width, height);
    return left !== 0;
  };

  return {
    camera,
    controls,
    view: current,
    home: () => before ?? home ?? current(),
    visit(to, seconds) {
      const from = home ?? trip?.to ?? current();
      this.travel(to, seconds);
      home = from;
    },
    travel(to, seconds = TRAVEL) {
      home = undefined;
      const from = current();
      highest = Math.max(usual, to.at?.y ?? usual);
      // The short way round.
      const turn = (to.azimuth ?? from.azimuth) - from.azimuth;
      const azimuth = from.azimuth + Math.atan2(Math.sin(turn), Math.cos(turn));
      trip = { from, to: { ...from, ...to, azimuth }, part: calm.matches ? 1 : 0, seconds };
    },
    stay: () => void (trip = home = undefined),
    fit,
    closest() {
      const { distance, polar, at } = vessel.view;
      const wide = 2 * vessel.half.x;
      const sides = ((wide + 0.3) / (wide + 0.5)) * (narrowest / Math.max(camera.aspect, narrowest));
      // The far side of the rim is what reaches furthest up in the picture.
      const back = vessel.inner.at(-1)![0];
      const across = Math.sin(polar) * (vessel.rim - at.y) + Math.cos(polar) * back;
      const beyond = Math.sin(polar) * back - Math.cos(polar) * (vessel.rim - at.y);
      const above = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (1 - (2 * (room.wanted + RIM_ROOM)) / canvas.clientHeight);
      const rim = (across / above - beyond) / distance;
      return Math.max(sides, rim);
    },
    nudge(azimuth, polar, zoom) {
      trip = home = undefined;
      const now = current();
      show({
        at: now.at,
        azimuth: now.azimuth + azimuth,
        polar: THREE.MathUtils.clamp(now.polar + polar, controls.minPolarAngle, controls.maxPolarAngle),
        distance: THREE.MathUtils.clamp(now.distance * zoom, controls.minDistance / further, controls.maxDistance / further),
      });
      controls.update();
    },
    flatten(flat) {
      const now = trip?.to ?? current();
      if ((further !== 1) === flat) return;
      further = flat ? FURTHER : 1;
      trip = undefined;
      [camera.near, camera.far] = flat ? [2, 140] : [0.04, 60];
      fit(camera.aspect);
      controls.minDistance = 0.9 * further;
      controls.maxDistance = 11 * further;
      controls.maxPolarAngle = flat ? Math.PI / 2 : 1.52;
      show(now);
      controls.update();
    },
    center() {
      const { at } = before ?? current();
      shift.set(at.x, at.y, at.z).sub(controls.target);
      controls.target.add(shift);
      camera.position.add(shift);
      camera.updateMatrixWorld();
    },
    loosen(free) {
      if (free === (before !== undefined)) return;
      controls.maxDistance *= free ? LOOSE.distance : 1 / LOOSE.distance;
      if (free) {
        before = home ?? trip?.to ?? current();
        trip = undefined;
        return;
      }
      const back = before!;
      before = undefined;
      this.travel(back);
    },
    raise: (pixels) => void (room.wanted = pixels),
    arrive() {
      room.given = room.wanted;
      makeRoom(0);
    },
    step(seconds) {
      const raising = makeRoom(seconds);
      if (!trip) {
        const moved = controls.update();
        stayInside();
        return moved || raising;
      }
      const { from, to } = trip;
      trip.part = Math.min(trip.part + seconds / trip.seconds, 1);
      const t = smooth(trip.part);
      show({
        azimuth: lerp(from.azimuth, to.azimuth, t),
        polar: lerp(from.polar, to.polar, t),
        distance: lerp(from.distance, to.distance, t),
        at: {
          x: lerp(from.at.x, to.at.x, t),
          y: lerp(from.at.y, to.at.y, t),
          z: lerp(from.at.z, to.at.z, t),
        },
      });
      if (trip.part === 1) trip = undefined;
      controls.update();
      return true;
    },
  };
}
