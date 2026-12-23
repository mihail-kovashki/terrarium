import { findItem, placementOf, samePlacement, type Item, type Placement } from "./items";
import type { Bed } from "./layers";
import type { JarState } from "./state";

/**
 * One step the player can take back. It touches only what that step changed, so
 * undoing it leaves everything that happened since, such as growth, alone.
 */
export interface Change {
  undo(state: JarState): void;
  redo(state: JarState): void;
}

const LONGEST = 200;

interface Step {
  change: Change;
  /** What the player did, in a word or two. */
  label: string;
}

/** Lasts until the page is closed. It is not part of the save. */
export class History {
  private readonly steps: Step[] = [];
  /** How many of the steps are in effect. The ones after that were taken back. */
  private at = 0;

  get canUndo(): boolean {
    return this.at > 0;
  }

  get canRedo(): boolean {
    return this.at < this.steps.length;
  }

  /** What was done, oldest first, including what was taken back. */
  get labels(): readonly string[] {
    return this.steps.map(({ label }) => label);
  }

  /** How many of them are in effect. */
  get position(): number {
    return this.at;
  }

  /** Records a change that has already been made. */
  record(change: Change, label = "Change"): void {
    this.steps.length = this.at;
    this.steps.push({ change, label });
    if (this.steps.length > LONGEST) this.steps.shift();
    this.at = this.steps.length;
  }

  undo(state: JarState): void {
    if (this.canUndo) this.steps[--this.at]!.change.undo(state);
  }

  redo(state: JarState): void {
    if (this.canRedo) this.steps[this.at++]!.change.redo(state);
  }

  /** Goes back or forward until this many steps are in effect. */
  go(state: JarState, position: number): void {
    const goal = Math.min(Math.max(position, 0), this.steps.length);
    while (this.at > goal) this.undo(state);
    while (this.at < goal) this.redo(state);
  }
}

export function soilChange(before: JarState["soil"], after: JarState["soil"]): Change {
  return {
    undo: (state) => void (state.soil = before),
    redo: (state) => void (state.soil = after),
  };
}

/** A change to the height of the ground, to what it is made of or to what is strewn on it. */
export function groundChange(before: Bed, after: Bed): Change {
  const set = (state: JarState, { soil, layers, scatter }: Bed) => void Object.assign(state, { soil, layers, scatter });
  return { undo: (state) => set(state, before), redo: (state) => set(state, after) };
}

/** Gives the jar another landscape and returns the step that did it. Nothing in the jar moves. */
export function setLandscape(state: JarState, landscape: JarState["landscape"]): Change {
  const before = state.landscape;
  state.landscape = landscape;
  return {
    undo: (state) => void (state.landscape = before),
    redo: (state) => void (state.landscape = landscape),
  };
}

/** Gives the water another level, or leaves it to the landscape. Nothing in the jar moves. */
export function waterChange(before: JarState["water"], after: JarState["water"]): Change {
  return {
    undo: (state) => void (state.water = before),
    redo: (state) => void (state.water = after),
  };
}

export function placedChange(id: number): Change {
  let taken: Taken | undefined;
  return {
    undo: (state) => void (taken = takeOut(state, id)),
    redo: (state) => putBack(state, taken),
  };
}

/** Takes an item out of the jar and returns the step that did it. */
export function removeItem(state: JarState, id: number): Change {
  let taken = takeOut(state, id);
  return {
    undo: (state) => putBack(state, taken),
    redo: (state) => void (taken = takeOut(state, id)),
  };
}

/** `raised` says that it was also put on top of everything else, by `putOnTop`. */
export function movedChange(id: number, before: Placement, after: Placement, raised?: Raised): Change {
  const move = (state: JarState, placement: Placement, index: number | undefined) => {
    const item = findItem(state, id);
    if (!item) return;
    Object.assign(item, placement);
    if (index !== undefined) putBack(state, { item: takeOut(state, id)!.item, index });
  };
  return {
    undo: (state) => move(state, before, raised?.from),
    redo: (state) => move(state, after, raised?.to),
  };
}

export function trimmedChange(id: number, before: Item["trim"], after: Item["trim"]): Change {
  const set = (state: JarState, trim: Item["trim"]) => {
    const item = findItem(state, id);
    if (item) item.trim = trim;
  };
  return {
    undo: (state) => set(state, before),
    redo: (state) => set(state, after),
  };
}

/** Several changes made at once, as a single step. */
export function together(changes: readonly Change[]): Change {
  return {
    undo: (state) => [...changes].reverse().forEach((change) => change.undo(state)),
    redo: (state) => changes.forEach((change) => change.redo(state)),
  };
}

/** Everything the player decides about some items, to compare with later. */
export type Arrangement = ReadonlyMap<number, { place: Placement; trim: Item["trim"]; cut: Item["cut"]; moss: number; group: Item["group"]; seed: number; model: Item["model"] }>;

export const arrangementOf = (items: readonly Item[]): Arrangement =>
  new Map(items.map((item) => [item.id, { place: placementOf(item), trim: item.trim, cut: item.cut, moss: item.moss, group: item.group, seed: item.seed, model: item.model }]));

/** The step from one arrangement to another of the same items, or nothing if they are alike. */
export function arrangedChange(before: Arrangement, after: Arrangement): Change | undefined {
  const same = [...before].every(([id, was]) => {
    const is = after.get(id);
    return is && samePlacement(was.place, is.place) && was.trim === is.trim && was.cut === is.cut && was.moss === is.moss && was.group === is.group && was.seed === is.seed && was.model === is.model;
  });
  if (same) return undefined;
  const set = (state: JarState, arrangement: Arrangement) => {
    for (const [id, { place, trim, cut, moss, group, seed, model }] of arrangement) {
      const item = findItem(state, id);
      if (item) Object.assign(item, place, { trim, cut, moss, group, seed, model });
    }
  };
  return { undo: (state) => set(state, before), redo: (state) => set(state, after) };
}

interface Raised {
  from: number;
  to: number;
}

/** What was put down last rests on the rest, and things rest in the order they are kept. */
export function putOnTop(state: JarState, id: number): Raised | undefined {
  const taken = takeOut(state, id);
  if (!taken) return undefined;
  state.items.push(taken.item);
  return { from: taken.index, to: state.items.length - 1 };
}

interface Taken {
  item: Item;
  index: number;
}

function takeOut(state: JarState, id: number): Taken | undefined {
  const index = state.items.findIndex((item) => item.id === id);
  if (index < 0) return undefined;
  return { item: state.items.splice(index, 1)[0]!, index };
}

function putBack(state: JarState, taken: Taken | undefined): void {
  if (taken) state.items.splice(taken.index, 0, taken.item);
}
