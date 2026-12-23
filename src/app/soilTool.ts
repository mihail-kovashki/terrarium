import type * as THREE from "three";
import { dabSoil, rampSoil, type HeldBrush } from "../sim/brushes";
import { pullSoil, SOIL, soilHeight, type Soil } from "../sim/soil";
import type { SoilView } from "../render/soil";
import { unitsPerPixel } from "./pointer";

export interface Brush {
  name: "pull" | "slope" | HeldBrush;
  label: string;
  hint: string;
  /** Whether it goes on working while it is held still. */
  held: boolean;
}

export const BRUSHES: readonly Brush[] = [
  { name: "pull", label: "Pull", hint: "Press on the ground and drag up or down", held: false },
  { name: "raise", label: "Raise", hint: "Hold to heap up the ground. With Alt it lowers", held: true },
  { name: "lower", label: "Lower", hint: "Hold to press the ground down. With Alt it raises", held: true },
  { name: "smooth", label: "Smooth", hint: "Hold to even out bumps. Shift does this with any brush", held: true },
  { name: "level", label: "Level", hint: "Make the ground as high as where you press", held: true },
  { name: "slope", label: "Slope", hint: "Drag from one height to another for an even slope", held: false },
  { name: "terrace", label: "Terrace", hint: "Hold to cut the ground into steps", held: true },
];

export const REACH = { smallest: 0.12, largest: 1 } as const;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  view: SoilView;
  pick(event: PointerEvent): THREE.Raycaster;
  soil(): Soil;
  /** Whether the soil may take this shape. */
  allows(soil: Soil): boolean;
  /** Called as the soil moves under the pointer. */
  change(soil: Soil): void;
  /** Called with how far the ground really moved, which is less near its limits. */
  moved(distance: number): void;
  /** Called once when the player lets go, with the soil from before the drag. */
  finish(before: Soil): void;
}

interface Stroke {
  pointer: number;
  brush: Brush["name"];
  /** Where it began. */
  x: number;
  z: number;
  /** Where it is now, while the pointer is over the ground. */
  at: { x: number; z: number } | undefined;
  startY: number;
  scale: number;
  before: Soil;
  amount: number;
  level: number;
}

/** Shapes the ground with whichever brush is chosen. */
export function createSoilTool(options: Options) {
  const { canvas, camera, view, pick } = options;
  let active = false;
  let brush = BRUSHES[0]!;
  let reach: number = SOIL.reach;
  let strength = 0.4;
  let stroke: Stroke | undefined;

  /** Ends a stroke where it is and records it. */
  const settle = () => {
    if (!stroke) return;
    const { before } = stroke;
    stroke = undefined;
    if (options.soil() !== before) options.finish(before);
  };

  const find = (event: PointerEvent) =>
    pick(event).intersectObject(view.mesh)[0];

  /** Gives the soil a new shape if there is room for it, and says how it went. */
  const reshape = (next: Soil, x: number, z: number): boolean => {
    if (!options.allows(next)) return false;
    const was = soilHeight(options.soil(), x, z);
    options.change(next);
    options.moved(Math.abs(soilHeight(next, x, z) - was));
    return true;
  };

  const pull = (held: Stroke, event: PointerEvent) => {
    const { x, z, before } = held;
    const amount = (held.startY - event.clientY) * held.scale;
    // Where it can't follow the pointer all the way, it goes as far as it can.
    for (const part of [1, 0.6, 0.3]) {
      const reached = held.amount + (amount - held.amount) * part;
      if (!reshape(reached === 0 ? before : pullSoil(before, x, z, reached, reach), x, z)) continue;
      held.amount = reached;
      break;
    }
  };

  /** Shift smooths whatever the brush, and Alt turns raising and lowering round. */
  const brushFor = ({ shiftKey, altKey }: PointerEvent): Brush["name"] => {
    if (shiftKey) return "smooth";
    if (altKey && brush.name === "raise") return "lower";
    if (altKey && brush.name === "lower") return "raise";
    return brush.name;
  };

  return {
    settle,
    get active() {
      return active;
    },
    set active(next: boolean) {
      settle();
      active = next;
      if (!next) view.highlight(null);
    },
    get brush() {
      return brush;
    },
    set brush(next: Brush) {
      settle();
      brush = next;
    },
    get reach() {
      return reach;
    },
    set reach(next: number) {
      reach = Math.min(Math.max(next, REACH.smallest), REACH.largest);
    },
    get strength() {
      return strength;
    },
    set strength(next: number) {
      strength = next;
    },
    /** Returns whether the press landed on the soil and is now ours. */
    press(event: PointerEvent): boolean {
      if (!active || stroke) return false;
      const hit = find(event);
      if (!hit) return false;
      const { x, z } = hit.point;
      stroke = {
        pointer: event.pointerId,
        brush: brushFor(event),
        x,
        z,
        at: { x, z },
        startY: event.clientY,
        scale: unitsPerPixel(camera, hit.distance, canvas.clientHeight),
        before: options.soil(),
        amount: 0,
        level: soilHeight(options.soil(), x, z),
      };
      return true;
    },
    move(event: PointerEvent) {
      if (!active) return;
      if (!stroke) {
        view.highlight(event.buttons || event.target !== canvas ? null : (find(event)?.point ?? null), reach);
        return;
      }
      if (event.pointerId !== stroke.pointer) return;
      // The release happened somewhere we could not see it.
      if (event.buttons === 0) return settle();
      if (stroke.brush === "pull") {
        view.highlight(null);
        return pull(stroke, event);
      }
      const point = find(event)?.point;
      stroke.at = point && { x: point.x, z: point.z };
      view.highlight(stroke.at ?? null, reach);
      if (stroke.brush === "slope" && stroke.at) {
        reshape(rampSoil(stroke.before, stroke, stroke.at, reach), stroke.at.x, stroke.at.z);
      }
    },
    /** Keeps a held brush working, and returns whether one is. */
    step(seconds: number): boolean {
      if (!stroke || stroke.brush === "pull" || stroke.brush === "slope") return false;
      const { at, level } = stroke;
      if (at) reshape(dabSoil(options.soil(), stroke.brush, { ...at, reach, strength, seconds, level }), at.x, at.z);
      return true;
    },
    release(event: PointerEvent) {
      if (event.pointerId === stroke?.pointer) settle();
    },
  };
}

export type SoilTool = ReturnType<typeof createSoilTool>;
