import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import type { ItemsView } from "../render/items";
import { lifeOf, type Life } from "../sim/life";
import type { JarState, View } from "../sim/state";

/** The plants fold away while the camera swings to the side. */
const REWIND_S = 1.6;
const LIFE_S = 13;
/** Everything stands still for a moment, so that the last plants arrive. */
const REST_S = 1.4;
const TURN = Math.PI / 2;

interface Options {
  state: JarState;
  view: ItemsView;
  orbit: OrbitCamera;
  /** Puts down whatever is in hand before it starts. */
  settle(): void;
  /** Draws the jar as it really is again. */
  done(): void;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Shows the jar growing from its first plant to today, while the camera makes a
 * quarter turn that ends where it began. Only the drawing changes. The jar
 * itself is never touched, so stopping halfway loses nothing.
 */
export function createWatchLife({ state, view, orbit, settle, done }: Options) {
  const button = document.querySelector<HTMLButtonElement>("#watch")!;
  const menu = document.querySelector<HTMLDetailsElement>(".jar")!;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let run: { life: Life; from: View; seconds: number; controls: boolean } | undefined;

  menu.addEventListener("toggle", () => {
    button.disabled = lifeOf(state.items) === undefined;
  });

  const look = ({ azimuth, polar, distance, at }: View, turned: number) => {
    const target = new THREE.Vector3(at.x, at.y, at.z);
    orbit.camera.position.setFromSphericalCoords(distance, polar, azimuth - turned).add(target);
    orbit.camera.lookAt(target);
  };

  const stop = () => {
    if (!run) return;
    const { from, controls } = run;
    run = undefined;
    look(from, 0);
    orbit.controls.enabled = controls;
    document.body.classList.remove("watching");
    done();
  };

  button.addEventListener("click", () => {
    settle();
    const life = lifeOf(state.items);
    if (!life) return;
    menu.open = false;
    run = { life, from: orbit.view(), seconds: 0, controls: orbit.controls.enabled };
    orbit.controls.enabled = false;
    document.body.classList.add("watching");
  });

  // Any click or key ends it, and does nothing else.
  for (const type of ["pointerdown", "keydown", "wheel"]) {
    window.addEventListener(
      type,
      (event) => {
        if (!run) return;
        event.stopImmediatePropagation();
        stop();
      },
      { capture: true, passive: true },
    );
  }
  document.addEventListener("visibilitychange", stop);

  return {
    show: () => void (button.hidden = false),
    /** Moves it on, and returns whether it is running. */
    step(seconds: number): boolean {
      if (!run) return false;
      run.seconds += seconds;
      const { life, from } = run;
      const grown = (run.seconds - REWIND_S) / LIFE_S;
      if (grown >= 1 + REST_S / LIFE_S) {
        stop();
        return true;
      }
      const part = Math.min(Math.max(grown, 0), 1);
      const turned = grown < 0 ? ease(run.seconds / REWIND_S) : 1 - ease(part);
      if (!calm.matches) look(from, TURN * turned);
      view.sync({ ...state, items: life.at(part) });
      return true;
    },
  };
}
