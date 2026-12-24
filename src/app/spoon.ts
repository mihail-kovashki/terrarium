import type { Material } from "../materials";
import { groundAt, paint, type Bed } from "../sim/layers";
import { scoop, spoonOf, tip, type Spoonful } from "../sim/spoon";
import type { Handled } from "./handSounds";

/** The spoon fills in this time, and tips out in this time, in seconds. */
const FILLS = 0.45;
const TIPS = 0.35;
/** Letting go sooner than this, without having moved, is a click. */
const CLICK = 0.2;
/** Moving further than this, for the spoon's size, carries what is on it away. */
const LEAVES = 0.35;

type Place = { x: number; z: number };

interface Options {
  bed(): Bed;
  /** Gives the ground a new shape if there is room for it, and says how it went. */
  reshape(next: Bed, x: number, z: number, by: Handled): boolean;
  /** Puts the ground back as it was. */
  change(bed: Bed): void;
  finish(before: Bed, what: string): void;
  material(): Material;
  reach(): number;
}

interface Stroke {
  before: Bed;
  from: Place;
  /** Undefined while the pointer is beside the ground. */
  at: Place | undefined;
  reach: number;
  held: number;
  carried: boolean;
  load: Spoonful;
  /** Set once it tips: the ground before that, and how far it has got, from 0 to 1. */
  tips?: { bed: Bed; onto: Place; done: number; paints?: string };
}

/**
 * One spoonful at a time. Dragging carries ground from one place to another,
 * a click brings one of the chosen material, and letting go beside the ground
 * takes it out of the jar.
 */
export function createSpoon({ bed, reshape, change, finish, material, reach }: Options) {
  let stroke: Stroke | undefined;

  /** Tips out as much as belongs to this time, always from the same start, so that nothing adds up. */
  const pour = (held: Stroke): boolean => {
    const { tips, load } = held;
    if (!tips) return true;
    const spot = { ...tips.onto, reach: held.reach };
    const next = tips.paints
      ? paint(tips.bed, tips.paints, { ...spot, strength: 1, seconds: tips.done, level: 0 })
      : tip(tips.bed, { ...load, amount: load.amount * tips.done }, spot);
    return reshape(next, spot.x, spot.z, { tool: "pours", on: tips.paints ?? load.material });
  };

  const end = (held: Stroke, what: string) => {
    stroke = undefined;
    finish(held.before, what);
  };

  /** Moves it on, and ends it once it is empty. */
  const goOn = (held: Stroke, seconds: number) => {
    const { tips } = held;
    if (!tips) {
      if (held.carried) return;
      held.held += seconds;
      const full = scoop(held.before, { ...held.from, reach: held.reach }, Math.min(held.held / FILLS, 1));
      if (reshape(full.bed, held.from.x, held.from.z, { tool: "spoon", on: groundAt(held.before, held.from.x, held.from.z) })) held.load = full.load;
      return;
    }
    tips.done = Math.min(tips.done + seconds / TIPS, 1);
    if (!pour(held)) {
      // There is no room for it there, so it goes back where it came from.
      stroke = undefined;
      change(held.before);
    } else if (tips.done === 1) end(held, held.carried ? "Moved a spoonful" : "Added a spoonful");
  };

  const release = () => {
    const held = stroke;
    if (!held || held.tips) return;
    if (held.carried) {
      if (held.at) held.tips = { bed: bed(), onto: held.at, done: 0 };
      else end(held, "Took out a spoonful");
      return;
    }
    change(held.before);
    if (held.held > CLICK) return void (stroke = undefined);
    const { name, onlyPainted } = material();
    held.load = spoonOf(name, held.reach);
    held.tips = { bed: held.before, onto: held.from, done: 0, ...(onlyPainted && { paints: name }) };
  };

  /** Ends whatever it is doing at once. */
  const settle = () => {
    release();
    if (stroke) goOn(stroke, TIPS);
  };

  return {
    settle,
    get busy() {
      return stroke !== undefined;
    },
    /** What shows of it. */
    get shown(): { at: Place | undefined; load: string; full: number; tips: boolean } | undefined {
      if (!stroke) return undefined;
      const { at, load, held, carried, tips } = stroke;
      const full = tips ? 1 - tips.done : carried ? 1 : Math.min(held / FILLS, 1);
      return { at: tips?.onto ?? at, load: load.material, full, tips: tips !== undefined };
    },
    press(at: Place) {
      settle();
      stroke = { before: bed(), from: at, at, reach: reach(), held: 0, carried: false, load: { material: "", amount: 0 } };
    },
    move(at: Place | undefined) {
      if (!stroke || stroke.tips) return;
      stroke.at = at;
      if (stroke.carried || (at && Math.hypot(at.x - stroke.from.x, at.z - stroke.from.z) < stroke.reach * LEAVES)) return;
      // However quick the hand was, it comes away with a full spoon.
      goOn(stroke, FILLS);
      stroke.carried = true;
    },
    release,
    cancel() {
      if (!stroke) return;
      const { before, tips } = stroke;
      // Once it was let go it is a step like any other, and only has to finish.
      if (tips) return settle();
      stroke = undefined;
      change(before);
    },
    step(seconds: number): boolean {
      if (stroke) goOn(stroke, seconds);
      return stroke !== undefined;
    },
  };
}
