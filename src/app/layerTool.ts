import type * as THREE from "three";
import { MATERIALS, type Material } from "../materials";
import type { SoilView } from "../render/soil";
import { digOut, paint, pour, spread, type Bed } from "../sim/layers";
import { LINE_STEP, withPoint, wayBetween, type LinePoint } from "../sim/lines";
import { patternLines, REPEATS, type PatternName } from "../sim/patterns";
import { SOIL, soilHeight, type Soil } from "../sim/soil";
import { aroundWall } from "../sim/wall";
import { pullIn } from "../sim/vessel";

export interface LayerWay {
  name: "here" | "all" | "stick";
  label: string;
  hint: string;
  /** What it is called in the list of steps. */
  done: string;
}

export const WAYS: readonly LayerWay[] = [
  { name: "here", label: "Pour", hint: "Hold on the glass or the ground to pour there", done: "Poured a layer" },
  { name: "all", label: "Pour all around", hint: "Hold anywhere on the ground for an even layer", done: "Poured a layer" },
  { name: "stick", label: "Stick", hint: "Draw on the layers through the glass to drag them along", done: "Drew in the layers" },
];

/** What the stick draws by itself all around the glass, or nothing for a line by hand. */
export const PATTERNS: readonly { name: PatternName | undefined; label: string; hint: string }[] = [
  { name: undefined, label: "By hand", hint: "Draw on the layers through the glass to drag them along" },
  { name: "peaks", label: "Peaks", hint: "Press on the layers and drag down, as deep as they should reach" },
  { name: "flames", label: "Flames", hint: "Down and up in turns. Press and drag down, as deep as they should reach" },
  { name: "petals", label: "Petals", hint: "Two curves that meet. Press and drag down, as deep as they should reach" },
];

export const POURS = { smallest: 0.15, largest: 0.8 } as const;
/** How fast an even layer grows, in units a second. */
const RISES = 0.09;
const STEADY = 0.35;
/** How far to the sides the ground lights up where the stick is. */
const STICK_SHOWN = 0.05;

interface Options {
  canvas: HTMLCanvasElement;
  view: SoilView;
  pick(event: PointerEvent): THREE.Raycaster;
  bed(): Bed;
  /** Whether the ground may take this shape. */
  allows(soil: Soil): boolean;
  change(bed: Bed): void;
  /** Called with how far the ground really moved. */
  moved(distance: number): void;
  /** Called once when the player lets go, with the ground from before. */
  finish(before: Bed, what: string): void;
}

interface Held {
  pointer: number;
  way: LayerWay;
  before: Bed;
  at: { x: number; z: number } | undefined;
  /** The last point of the line, while one is being drawn. */
  tip?: LinePoint | undefined;
  /** Where the pattern was last drawn to. */
  drawn?: { along: number; depth: number };
}

/** Pours layers at the glass, and draws through them with a thin stick. */
export function createLayerTool({ canvas, view, pick, bed, allows, change, moved, finish }: Options) {
  let active = false;
  let way = WAYS[0]!;
  let material = MATERIALS.find(({ name }) => name === "ochre-sand")!;
  let reach = 0.4;
  let held: Held | undefined;
  let pattern = PATTERNS[0]!;
  let repeats = 18;

  const find = (event: PointerEvent) => pick(event).intersectObject(view.mesh)[0];

  /** The spot on the ground for a place that was pointed at, also when that was on the glass. */
  const spot = ({ point }: THREE.Intersection) => {
    const { vessel } = bed().soil;
    const [x, z] = pullIn(vessel, point.x, point.z, vessel.innerRadius - 0.02);
    return { x, z };
  };

  const show = (hit: THREE.Intersection | undefined) =>
    view.highlight(hit ? (way.name === "stick" ? { x: hit.point.x, z: hit.point.z } : spot(hit)) : null, way.name === "stick" ? STICK_SHOWN : way.name === "all" ? 9 : reach);

  const settle = () => {
    if (!held) return;
    const { before, way } = held;
    held = undefined;
    const now = bed();
    if (now.soil !== before.soil || now.layers !== before.layers || now.lines !== before.lines) finish(before, way.done);
  };

  const put = (next: Bed, { x, z }: { x: number; z: number }) => {
    const { soil } = bed();
    if (next.soil !== soil && !allows(next.soil)) return;
    change(next);
    moved(Math.abs(soilHeight(next.soil, x, z) - soilHeight(soil, x, z)));
  };

  /** Takes the stick to another place at the glass. Off the glass it is lifted out. */
  const draw = (stroke: Held, hit: THREE.Intersection | undefined) => {
    const to = hit && view.atGlass(hit);
    if (!to) return void (stroke.tip = undefined);
    const now = bed();
    const { lines } = now;
    if (!stroke.tip) {
      stroke.tip = to;
      return change({ ...now, lines: [...lines, withPoint([], to)] });
    }
    const gone = Math.hypot(wayBetween(stroke.tip.along, to.along) * aroundWall(now.soil.vessel), to.y - stroke.tip.y);
    if (gone < LINE_STEP) return;
    stroke.tip = to;
    change({ ...now, lines: [...lines.slice(0, -1), withPoint(lines.at(-1)!, to)] });
    moved(gone * 0.2);
  };

  /** Draws the pattern again from the ground as it was, as deep as the pointer is and with one of its repeats there. */
  const repeat = (stroke: Held, hit: THREE.Intersection | undefined) => {
    const to = hit && view.atGlass(hit);
    if (!to || !pattern.name) return;
    const { before, drawn } = stroke;
    const depth = Math.min(Math.max(to.top - to.y, 0), to.top - SOIL.lowest);
    // Every change draws all of it again, so the smallest ones are left out.
    if (drawn && Math.abs(depth - drawn.depth) < 0.01) return;
    stroke.drawn = { along: drawn?.along ?? to.along, depth };
    const lines = depth < LINE_STEP ? [] : patternLines(before.soil, { name: pattern.name, count: repeats, depth, along: stroke.drawn.along });
    change({ ...bed(), lines: lines.length > 0 ? [...before.lines, ...lines] : before.lines });
    moved(0.01);
  };
  const stick = (stroke: Held, hit: THREE.Intersection | undefined) => (pattern.name ? repeat(stroke, hit) : draw(stroke, hit));

  return {
    settle,
    /** Drops what is being poured or drawn as if it had never begun. */
    cancel() {
      if (!held) return;
      const { before } = held;
      held = undefined;
      change(before);
      view.highlight(null);
    },
    get active() {
      return active;
    },
    set active(next: boolean) {
      settle();
      active = next;
      if (!next) view.highlight(null);
    },
    get way() {
      return way;
    },
    set way(next: LayerWay) {
      settle();
      way = next;
    },
    get material() {
      return material;
    },
    set material(next: Material) {
      settle();
      material = next;
      // The stick needs no material, so whoever picks one wants to pour.
      if (way.name === "stick") way = WAYS[0]!;
    },
    get pattern() {
      return pattern;
    },
    set pattern(next: (typeof PATTERNS)[number]) {
      settle();
      pattern = next;
    },
    /** How often a pattern repeats around the glass. */
    get repeats() {
      return repeats;
    },
    set repeats(next: number) {
      settle();
      repeats = Math.round(Math.min(Math.max(next, REPEATS.fewest), REPEATS.most));
    },
    get reach() {
      return reach;
    },
    set reach(next: number) {
      reach = Math.min(Math.max(next, POURS.smallest), POURS.largest);
    },
    /** Takes out all the ground that can be dug. */
    empty() {
      settle();
      const before = bed();
      const after = digOut(before);
      if (!allows(after.soil)) return;
      change(after);
      finish(before, "Dug everything out");
    },
    /** Whether a press is under way that has not been let go. */
    get dragging() {
      return held !== undefined;
    },
    press(event: PointerEvent): boolean {
      if (!active || held) return false;
      const hit = find(event);
      if (!hit) return false;
      held = { pointer: event.pointerId, way, before: bed(), at: spot(hit) };
      if (way.name === "stick") stick(held, hit);
      show(hit);
      return true;
    },
    move(event: PointerEvent) {
      if (!active) return;
      if (!held) return show(event.buttons || event.target !== canvas ? undefined : find(event));
      if (event.pointerId !== held.pointer) return;
      if (event.buttons === 0) return settle();
      const hit = find(event);
      if (held.way.name === "stick") stick(held, hit);
      else held.at = hit && spot(hit);
      show(hit);
    },
    /** Pours on while it is held, and returns whether it does. */
    step(seconds: number): boolean {
      if (!held || held.way.name === "stick") return false;
      const { at } = held;
      if (!at) return true;
      const now = bed();
      const dab = { ...at, reach, strength: STEADY, seconds, level: 0 };
      // What grows is laid as a sheet, and never heaped up.
      if (material.onlyPainted) put(paint(now, material.name, held.way.name === "all" ? { ...dab, reach: 9 } : dab), at);
      else put(held.way.name === "all" ? spread(now, material.name, RISES * seconds) : pour(now, material.name, dab), at);
      return true;
    },
    release(event: PointerEvent) {
      if (event.pointerId === held?.pointer) settle();
      if (event.pointerType === "touch") view.highlight(null);
    },
  };
}

export type LayerTool = ReturnType<typeof createLayerTool>;
