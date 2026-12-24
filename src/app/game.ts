import type * as THREE from "three";
import type { Landscape } from "../landscape";
import type { ItemsView } from "../render/items";
import type { JarState } from "../sim/state";
import type { Covers } from "./covers";
import type { createLately } from "./lately";
import type { Picker } from "./pointer";
import type { createSounds } from "./sound";

/**
 * What an experiment may need of the game, so that it can be made without a
 * line in `main.ts`. It is made while the page starts, before the tools and the
 * landscape are there. So call the functions only later, when something happens.
 */
export interface Game {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  state: JarState;
  items: ItemsView;
  sounds: ReturnType<typeof createSounds>;
  /** Whether this is the whole game, or the one with its experiments off. */
  whole: boolean;
  /** What the player did to this jar of late that brings somebody. */
  lately: ReturnType<typeof createLately>;
  /** The ray from the eye through where the pointer is. */
  pick: Picker;
  /** The landscape as it shows now, with its season and its hour. */
  look(): Landscape;
  /** The hour it is in the jar. */
  hour(): number;
  /** Knows whether something lies over the jar now. An experiment adds its own by returning a `cover`. */
  covers: Covers;
  /** Whether the player is in the middle of a gesture, with a thing or with a tool. Close nothing and end nothing meanwhile. */
  dragging(): boolean;
  /** Whether something is in the player's hand: a thing they carry or have chosen, or a tool. */
  atWork(): boolean;
  /** Shows the light again, after an experiment's own has changed. */
  relight(): void;
  /** The jar as it is on an evening, with whoever lives there where they like to be. */
  atDusk(): JarState;
  /** Puts down every tool and whatever is being dragged. Before something opens over the jar. */
  putDown(): void;
  /** Dresses the jar again, after something else was drawn with what all jars share. */
  dress(): void;
  /** The jar has changed and should be saved. */
  changed(): void;
}
