import type * as THREE from "three";
import { MATERIALS, type Material } from "../materials";
import { rampSoil, type Dab, type HeldBrush } from "../sim/brushes";
import { dabBed, dug, paint, pour, type Bed } from "../sim/layers";
import { pullSoil, SOIL, soilHeight, type Soil } from "../sim/soil";
import type { SoilView } from "../render/soil";
import { unitsPerPixel } from "./pointer";

export interface Brush {
  name: "pull" | "slope" | "pour" | "paint" | HeldBrush;
  label: string;
  hint: string;
  /** Whether it goes on working while it is held still. */
  held: boolean;
  /** Whether it needs something to pour or paint with. */
  material?: boolean;
}

export const BRUSHES: readonly Brush[] = [
  { name: "pull", label: "Pull", hint: "Press on the ground and drag up or down", held: false },
  { name: "raise", label: "Raise", hint: "Hold to heap up the ground. With Alt it lowers", held: true },
  { name: "lower", label: "Lower", hint: "Hold to dig, down to what lies below. With Alt it raises", held: true },
  { name: "smooth", label: "Smooth", hint: "Hold to even out bumps. Shift does this with any brush", held: true },
  { name: "level", label: "Level", hint: "Make the ground as high as where you press", held: true },
  { name: "slope", label: "Slope", hint: "Drag from one height to another for an even slope", held: false },
  { name: "terrace", label: "Terrace", hint: "Hold to cut the ground into steps", held: true },
  { name: "pour", label: "Pour", hint: "Hold to pour a layer on top, which shows through the glass", held: true, material: true },
  { name: "paint", label: "Paint", hint: "Change what the surface is made of, without changing its height", held: true, material: true },
];

export const REACH = { smallest: 0.12, largest: 1 } as const;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  view: SoilView;
  pick(event: PointerEvent): THREE.Raycaster;
  bed(): Bed;
  /** Whether the soil may take this shape. */
  allows(soil: Soil): boolean;
  /** Called as the soil moves under the pointer. */
  change(bed: Bed): void;
  /** Called with how far the ground really moved, which is less near its limits. */
  moved(distance: number): void;
  /** Called once when the player lets go, with the ground from before the stroke. */
  finish(before: Bed): void;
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
  before: Bed;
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
  let material = MATERIALS[1]!;
  let stroke: Stroke | undefined;

  /** Ends a stroke where it is and records it. */
  const settle = () => {
    if (!stroke) return;
    const { before } = stroke;
    stroke = undefined;
    const now = options.bed();
    if (now.soil !== before.soil || now.layers !== before.layers) options.finish(before);
  };

  const find = (event: PointerEvent) =>
    pick(event).intersectObject(view.mesh)[0];

  /** Gives the ground a new shape if there is room for it, and says how it went. */
  const reshape = (next: Bed, x: number, z: number): boolean => {
    const { soil } = options.bed();
    if (next.soil !== soil && !options.allows(next.soil)) return false;
    options.change(next);
    options.moved(Math.abs(soilHeight(next.soil, x, z) - soilHeight(soil, x, z)));
    return true;
  };

  const pull = (held: Stroke, event: PointerEvent) => {
    const { x, z, before } = held;
    const amount = (held.startY - event.clientY) * held.scale;
    // Where it can't follow the pointer all the way, it goes as far as it can.
    for (const part of [1, 0.6, 0.3]) {
      const reached = held.amount + (amount - held.amount) * part;
      // Pulling moves the ground with all its layers.
      const next = reached === 0 ? before : { ...before, soil: pullSoil(before.soil, x, z, reached, reach) };
      if (!reshape(next, x, z)) continue;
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

  const work = (bed: Bed, name: Brush["name"], dab: Dab): Bed => {
    if (name === "pull" || name === "slope") return bed;
    if (name === "paint" || (name === "pour" && material.onlyPainted)) return paint(bed, material.name, dab);
    return name === "pour" ? pour(bed, material.name, dab) : dabBed(bed, name, dab);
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
    get material() {
      return material;
    },
    set material(next: Material) {
      settle();
      material = next;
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
        before: options.bed(),
        amount: 0,
        level: soilHeight(options.bed().soil, x, z),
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
        const { soil, layers } = stroke.before;
        const after = rampSoil(soil, stroke, stroke.at, reach);
        reshape({ soil: after, layers: dug(layers, soil, after) }, stroke.at.x, stroke.at.z);
      }
    },
    /** Keeps a held brush working, and returns whether one is. */
    step(seconds: number): boolean {
      if (!stroke || stroke.brush === "pull" || stroke.brush === "slope") return false;
      const { at, level } = stroke;
      if (at) reshape(work(options.bed(), stroke.brush, { ...at, reach, strength, seconds, level }), at.x, at.z);
      return true;
    },
    release(event: PointerEvent) {
      if (event.pointerId === stroke?.pointer) settle();
    },
  };
}

export type SoilTool = ReturnType<typeof createSoilTool>;
