import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { View } from "../sim/state";
import { pullIn, type Vessel } from "../sim/vessel";

/** How long it takes to move to another view, in seconds. */
const TRAVEL = 0.9;
/** The point it circles stays this far from the glass, above the first of these heights and below the rim. */
const MARGIN = 0.1;
const LOWEST = 0.3;
const BELOW_RIM = 0.4;

export interface OrbitCamera {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  view(): View;
  /** Travels to another view. What is left out stays as it is. */
  travel(to: Partial<View>): void;
  /** Moves the camera on, and returns whether it moved. */
  step(seconds: number): boolean;
}

/** A camera that circles a point in the vessel and never goes under the table. */
export function createOrbitCamera(
  canvas: HTMLCanvasElement,
  view: View,
  vessel: Vessel,
): OrbitCamera {
  const camera = new THREE.PerspectiveCamera(32, 1, 0.04, 60);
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

  const show = ({ at, distance, polar, azimuth }: View) => {
    controls.target.set(at.x, at.y, at.z);
    camera.position.setFromSphericalCoords(distance, polar, azimuth).add(controls.target);
  };
  show(view);
  controls.update();

  const current = (): View => ({
    azimuth: controls.getAzimuthalAngle(),
    polar: controls.getPolarAngle(),
    distance: controls.getDistance(),
    at: { x: controls.target.x, y: controls.target.y, z: controls.target.z },
  });

  let trip: { from: View; to: View; part: number } | undefined;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  // The player's own hand always comes first.
  controls.addEventListener("start", () => void (trip = undefined));

  /** Moves what the camera circles back into the jar, and the camera with it. */
  const shift = new THREE.Vector3();
  const stayInside = () => {
    const { target } = controls;
    const [x, z] = pullIn(vessel, target.x, target.z, vessel.innerRadius - MARGIN);
    shift.set(
      x - target.x,
      THREE.MathUtils.clamp(target.y, LOWEST, vessel.rim - BELOW_RIM) - target.y,
      z - target.z,
    );
    if (shift.lengthSq() < 1e-12) return;
    target.add(shift);
    camera.position.add(shift);
  };

  return {
    camera,
    controls,
    view: current,
    travel(to) {
      const from = current();
      // The short way round.
      const turn = (to.azimuth ?? from.azimuth) - from.azimuth;
      const azimuth = from.azimuth + Math.atan2(Math.sin(turn), Math.cos(turn));
      trip = { from, to: { ...from, ...to, azimuth }, part: calm.matches ? 1 : 0 };
    },
    step(seconds) {
      if (!trip) {
        const moved = controls.update();
        stayInside();
        return moved;
      }
      const { from, to } = trip;
      trip.part = Math.min(trip.part + seconds / TRAVEL, 1);
      const t = trip.part * trip.part * (3 - 2 * trip.part);
      const between = (a: number, b: number) => a + (b - a) * t;
      show({
        azimuth: between(from.azimuth, to.azimuth),
        polar: between(from.polar, to.polar),
        distance: between(from.distance, to.distance),
        at: {
          x: between(from.at.x, to.at.x),
          y: between(from.at.y, to.at.y),
          z: between(from.at.z, to.at.z),
        },
      });
      if (trip.part === 1) trip = undefined;
      controls.update();
      return true;
    },
  };
}
