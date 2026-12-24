import type * as THREE from "three";
import { MATERIALS, type Material } from "../materials";
import { rampSoil, type Dab, type HeldBrush } from "../sim/brushes";
import { dabBed, dug, groundAt, paint, pour, type Bed } from "../sim/layers";
import { SCATTERS, type Scatter } from "../scatters";
import { strew, sweep } from "../sim/scatter";
import { RAKE } from "../sim/rake";
import { pullSoil, SOIL, soilHeight, type Soil } from "../sim/soil";
import { pullIn } from "../sim/vessel";
import type { SoilView } from "../render/soil";
import { troddenPictures } from "../render/troddenGrain";
import { heldAbove, unitsPerPixel, type Picker } from "./pointer";
import type { Handled } from "./handSounds";
import { createRake } from "./rake";
import { createSpoon } from "./spoon";
import { createTreading } from "./treading";

export interface Brush {
  name: "spoon" | "rake" | "path" | "pull" | "slope" | "pour" | "paint" | "strew" | "sweep" | HeldBrush;
  label: string;
  hint: string;
  /** Whether it goes on working while it is held still. */
  held: boolean;
  /** What it needs to be told to use. */
  needs?: "material" | "scatter";
  /** The button it shares with others like it. */
  within?: "flatten" | "scatter";
  /** Whether it waits behind the button for more brushes. */
  further?: boolean;
}

export const BRUSHES: readonly Brush[] = [
  { name: "pull", label: "Pull", hint: "Press on the ground and drag up or down", held: false },
  { name: "lower", label: "Dig", hint: "Hold to dig, down to what lies below. With Alt it raises", held: true },
  { name: "pour", label: "Pour", hint: "Hold to pour a layer on top, which shows through the glass", held: true, needs: "material" },
  { name: "paint", label: "Paint", hint: "Change what the surface is made of, without changing its height", held: true, needs: "material" },
  { name: "strew", label: "Scatter", hint: "Hold to strew small things on the ground", held: true, needs: "scatter", within: "scatter" },
  { name: "raise", label: "Raise", hint: "Hold to heap up the ground. With Alt it digs", held: true, further: true },
  { name: "smooth", label: "Smooth", hint: "Hold to even out bumps. Shift does this with any brush", held: true, further: true },
  { name: "level", label: "Level", hint: "Make the ground as high as where you press", held: true, within: "flatten", further: true },
  { name: "slope", label: "Slope", hint: "Drag from one height to another for an even slope", held: false, within: "flatten", further: true },
  { name: "terrace", label: "Terrace", hint: "Hold to cut the ground into steps", held: true, within: "flatten", further: true },
  { name: "sweep", label: "Sweep away", hint: "Hold to sweep small things away", held: true, needs: "scatter", within: "scatter" },
];

/** Only with the experiment "hands". It comes last, so that the others keep their numbers. */
const SPOON: Brush = {
  name: "spoon",
  label: "Spoon",
  hint: "Drag to carry ground from one place to another, or out of the jar. Click to add a spoonful of the chosen material",
  held: false,
  needs: "material",
};
const RAKING: Brush = {
  name: "rake",
  label: "Rake",
  hint: "Draw lines in the sand. Along a stone, it goes around it in rings",
  held: false,
};
/** Only with the experiment "path". */
const PATH: Brush = {
  name: "path",
  label: "Path",
  hint: "Drag to wear a path into moss and grass. Going over it again wears it deeper, and Shift wipes it away",
  held: false,
};
/** Half the width of a path that somebody just began. */
const PATH_WIDE = 0.1;
/** Hand tools have a way of working of their own. */
type ByHand = "spoon" | "rake" | "path";
const SPOON_REACH = 0.3;
const SPOON_MOST = 0.5;

/** What each of them is called in the list of steps. */
const DONE: Record<Exclude<Brush["name"], ByHand>, string> = {
  pull: "Pulled the ground",
  raise: "Raised the ground",
  lower: "Dug",
  smooth: "Smoothed the ground",
  level: "Levelled the ground",
  slope: "Made a slope",
  terrace: "Made terraces",
  pour: "Poured a layer",
  paint: "Painted the ground",
  strew: "Scattered",
  sweep: "Swept",
};

/** A press that misses the ground by up to so many pixels was still meant for it, or the jar would turn away under the tool. */
const NEARLY = [8, 16, 24] as const;
const AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)] as const);

/** Stands for the keyboard among the pointers. */
const KEYS = -1;

export const REACH = { smallest: 0.12, largest: 1 } as const;

interface Options {
  canvas: HTMLCanvasElement;
  camera: THREE.PerspectiveCamera;
  view: SoilView;
  pick: Picker;
  bed(): Bed;
  /** Whether the soil may take this shape. */
  allows(soil: Soil): boolean;
  /** Whether there are a spoon and a rake among the brushes. */
  byHand: boolean;
  /** Whether feet can wear a path. */
  treads: boolean;
  /** How old the jar is. */
  age(): number;
  /** The stones that a rake goes around. */
  stones(): readonly { x: number; z: number; radius: number }[];
  /** Called as the soil moves under the pointer. */
  change(bed: Bed): void;
  /** Called with how far the ground really moved, which is less near its limits, and by which hand tool. */
  moved(distance: number, by?: Handled): void;
  /** Called once when the player lets go, with the ground from before the stroke. */
  finish(before: Bed, what: string): void;
}

interface Stroke {
  pointer: number;
  brush: Exclude<Brush["name"], ByHand>;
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
  const brushes = [...BRUSHES, ...(options.byHand ? [SPOON, RAKING] : []), ...(options.treads ? [PATH] : [])];
  // Whoever switched the spoon on wants to try it.
  let brush = options.byHand ? SPOON : BRUSHES[0]!;
  let reach: number = SOIL.reach;
  let spoonReach = SPOON_REACH;
  const reachNow = () => (brush === SPOON ? spoonReach : brush === RAKING ? RAKE.wide : brush === PATH ? PATH_WIDE : reach);
  /** The pointer that holds the spoon or the rake, and what it points at when nothing is held. */
  let spooning: number | undefined;
  let over: { x: number; z: number } | undefined;
  /** Where the press of the spoon or the rake began, in pixels. */
  let from = { x: 0, y: 0 };
  let strength = 0.4;
  let material = MATERIALS[1]!;
  let scatter = SCATTERS[0]!;
  /** The part of a piece that is still to fall. */
  let due = 0;
  let stroke: Stroke | undefined;

  /** Ends a stroke where it is and records it. */
  const settle = () => {
    spooning = undefined;
    spoon.settle();
    rake.settle();
    treading.settle();
    if (!stroke) return;
    const { before, brush } = stroke;
    stroke = undefined;
    const now = options.bed();
    if (now.soil !== before.soil || now.layers !== before.layers || now.scatter !== before.scatter || now.furrows !== before.furrows || now.trails !== before.trails) options.finish(before, DONE[brush]);
  };

  const find = (event: PointerEvent, offset?: readonly [number, number]) =>
    pick(event, offset).intersectObject(view.mesh)[0];
  /** The ground right under a press, or else the nearest beside it. */
  const findNear = (event: PointerEvent) => {
    const hit = find(event);
    if (hit) return hit;
    for (const far of NEARLY) {
      for (const [right, down] of AROUND) {
        const beside = find(event, [right * far, down * far]);
        if (beside) return beside;
      }
    }
    return undefined;
  };
  /** Where the spoon or the rake is. The spoon digs right under a finger and rises from there, and the rake is always held above it. */
  const findTool = (event: PointerEvent) =>
    find(event, heldAbove(event, brush !== SPOON ? undefined : Math.hypot(event.clientX - from.x, event.clientY - from.y)));

  /** Gives the ground a new shape if there is room for it, and says how it went. */
  const reshape = (next: Bed, x: number, z: number, by?: Handled): boolean => {
    const { soil } = options.bed();
    if (next.soil !== soil && !options.allows(next.soil)) return false;
    options.change(next);
    options.moved(Math.abs(soilHeight(next.soil, x, z) - soilHeight(soil, x, z)), by);
    return true;
  };

  const spoon = createSpoon({
    bed: options.bed,
    reshape,
    change: options.change,
    finish: options.finish,
    material: () => material,
    reach: () => spoonReach,
  });

  const rake = createRake({ bed: options.bed, change: options.change, moved: (distance, { x, z }) => options.moved(distance, { tool: "rake", on: groundAt(options.bed(), x, z) }), finish: options.finish, stones: options.stones, seen: view.seen });
  const treading = createTreading({ bed: options.bed, age: options.age, change: options.change, moved: (distance, { x, z }) => options.moved(distance, { tool: "rake", on: groundAt(options.bed(), x, z) }), finish: options.finish });
  /** The hand tool that is chosen. */
  const tool = () => (brush === RAKING ? rake : brush === PATH ? treading : spoon);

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

  /** Shift smooths whatever the brush but a path, and Alt turns raising and lowering round. */
  const brushFor = ({ shiftKey, altKey }: PointerEvent): Stroke["brush"] | undefined => {
    // Paths are wiped by the tool that makes them, no wider than they are.
    if (brush.name === "path") return undefined;
    if (shiftKey) return "smooth";
    if (brush.name === "spoon" || brush.name === "rake") return undefined;
    if (altKey && brush.name === "raise") return "lower";
    if (altKey && brush.name === "lower") return "raise";
    return brush.name;
  };

  const work = (bed: Bed, name: Stroke["brush"], dab: Dab): Bed => {
    if (name === "pull" || name === "slope") return bed;
    if (name === "sweep") return { ...bed, scatter: sweep(bed.scatter, dab) };
    if (name === "strew") {
      due += scatter.rate * (0.15 + 0.85 * dab.strength) * dab.seconds;
      const seeds = Array.from({ length: Math.floor(due) }, () => Math.floor(Math.random() * 2 ** 20));
      due -= seeds.length;
      return { ...bed, scatter: strew(bed.soil.vessel, bed.scatter, scatter.name, dab, seeds) };
    }
    if (name === "paint" || (name === "pour" && material.onlyPainted)) return paint(bed, material.name, dab);
    return name === "pour" ? pour(bed, material.name, dab) : dabBed(bed, name, dab);
  };

  /** Where the brush is when it is moved with the keyboard. */
  const cursor = { x: 0, z: 0 };

  return {
    settle,
    brushes,
    /** What the hand holds over the ground, for whoever draws it. */
    get hand(): { at: { x: number; z: number } | undefined; reach: number; load: string | undefined; full: number; tips: boolean } | undefined {
      if (!active || !options.byHand) return undefined;
      const at = stroke ? stroke.at : over;
      const name = stroke?.brush ?? brush.name;
      if (name === "spoon") return { at, load: undefined, full: 0, tips: false, reach: spoonReach, ...spoon.shown };
      if (name === "pour" && !material.onlyPainted) return { at, reach: spoonReach, load: material.name, full: 1, tips: stroke !== undefined };
      return undefined;
    },
    /** The rake over the ground, and which way it goes once it is drawn. */
    get rake(): { at: { x: number; z: number }; heading: number | undefined; drawn: boolean } | undefined {
      if (!active || brush !== RAKING || stroke) return undefined;
      const { shown } = rake;
      if (shown) return { ...shown, drawn: true };
      return over && { at: over, heading: undefined, drawn: false };
    },
    /** Puts back what the spoon or the rake is in the middle of. */
    dropInHand() {
      spooning = undefined;
      spoon.cancel();
      rake.cancel();
      treading.cancel();
    },
    /** Drops a stroke as if it had never begun. */
    cancel() {
      spooning = undefined;
      spoon.cancel();
      rake.cancel();
      treading.cancel();
      if (!stroke) return;
      const { before } = stroke;
      stroke = undefined;
      options.change(before);
      view.highlight(null);
    },
    /** Moves the brush over the ground without a pointer. */
    moveCursor(dx: number, dz: number) {
      const { vessel } = options.bed().soil;
      [cursor.x, cursor.z] = pullIn(vessel, cursor.x + dx, cursor.z + dz, vessel.innerRadius - 0.05);
      if (stroke?.pointer === KEYS) stroke.at = { ...cursor };
      view.highlight(cursor, reachNow());
    },
    /** Works with the brush where the keyboard put it, until it is settled. Pulling and sloping need a pointer, so they raise. */
    pressCursor() {
      if (!active || stroke) return;
      const before = options.bed();
      const name = brush.name === "pull" || brush.name === "slope" ? "raise" : brush.name === "spoon" ? "pour" : brush.name === "rake" || brush.name === "path" ? "smooth" : brush.name;
      stroke = { pointer: KEYS, brush: name, ...cursor, at: { ...cursor }, startY: 0, scale: 0, before, amount: 0, level: soilHeight(before.soil, cursor.x, cursor.z) };
      view.highlight(cursor, reachNow());
    },
    get active() {
      return active;
    },
    set active(next: boolean) {
      settle();
      active = next;
      over = undefined;
      if (!next) view.highlight(null);
    },
    get brush() {
      return brush;
    },
    set brush(next: Brush) {
      settle();
      brush = next;
      // They take some frames to draw, which would show in the middle of the first steps.
      if (next === PATH) setTimeout(troddenPictures, 60);
    },
    get material() {
      return material;
    },
    set material(next: Material) {
      settle();
      material = next;
    },
    get scatter() {
      return scatter;
    },
    set scatter(next: Scatter) {
      settle();
      scatter = next;
    },
    get reach() {
      return reachNow();
    },
    set reach(next: number) {
      const fitting = Math.min(Math.max(next, REACH.smallest), REACH.largest);
      if (brush === SPOON) spoonReach = Math.min(fitting, SPOON_MOST);
      else if (brush !== RAKING && brush !== PATH) reach = fitting;
    },
    get strength() {
      return strength;
    },
    set strength(next: number) {
      strength = next;
    },
    /** Whether a press is under way that has not been let go. */
    get dragging() {
      return stroke !== undefined || spooning !== undefined;
    },
    /** Returns whether the press landed on the soil and is now ours. */
    press(event: PointerEvent): boolean {
      if (!active || stroke || spooning !== undefined) return false;
      const name = brushFor(event);
      if (!name) {
        from = { x: event.clientX, y: event.clientY };
        const spot = (findTool(event) ?? findNear(event))?.point;
        if (!spot) return false;
        spooning = event.pointerId;
        if (brush === PATH) treading.press({ x: spot.x, z: spot.z }, event.shiftKey);
        else (brush === RAKING ? rake : spoon).press({ x: spot.x, z: spot.z });
        return true;
      }
      const hit = findNear(event);
      if (!hit) return false;
      const { x, z } = hit.point;
      stroke = {
        pointer: event.pointerId,
        brush: name,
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
      if (spooning !== undefined) {
        if (event.pointerId !== spooning) return;
        if (event.buttons === 0) return settle();
      }
      if (!stroke) {
        const found = (event.buttons && spooning === undefined) || event.target !== canvas ? undefined : (spooning === undefined ? find(event) : findTool(event))?.point;
        over = found && { x: found.x, z: found.z };
        if (spooning !== undefined) tool().move(over);
        view.highlight(over ?? null, reachNow());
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
        reshape({ ...stroke.before, soil: after, layers: dug(layers, soil, after) }, stroke.at.x, stroke.at.z);
      }
    },
    /** Keeps a held brush working, and returns whether one is. */
    step(seconds: number): boolean {
      if (spoon.step(seconds)) return true;
      if (!stroke || stroke.brush === "pull" || stroke.brush === "slope") return false;
      const { at, level } = stroke;
      if (at) reshape(work(options.bed(), stroke.brush, { ...at, reach, strength, seconds, level }), at.x, at.z);
      return true;
    },
    release(event: PointerEvent) {
      if (event.pointerId === stroke?.pointer) settle();
      if (event.pointerId === spooning) {
        spooning = undefined;
        if (event.type === "pointercancel") tool().cancel();
        else if (brush === RAKING) rake.settle();
        else if (brush === PATH) treading.settle();
        else spoon.release();
      }
      // A finger that is gone points at nothing.
      if (event.pointerType === "touch") {
        over = undefined;
        view.highlight(null);
      }
    },
  };
}

export type SoilTool = ReturnType<typeof createSoilTool>;
