import { findItem, type Item, type Placement } from "./items";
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

/** Lasts until the page is closed. It is not part of the save. */
export class History {
  private readonly done: Change[] = [];
  private readonly undone: Change[] = [];

  get canUndo(): boolean {
    return this.done.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }

  /** Records a change that has already been made. */
  record(change: Change): void {
    this.done.push(change);
    if (this.done.length > LONGEST) this.done.shift();
    this.undone.length = 0;
  }

  undo(state: JarState): void {
    const change = this.done.pop();
    if (!change) return;
    change.undo(state);
    this.undone.push(change);
  }

  redo(state: JarState): void {
    const change = this.undone.pop();
    if (!change) return;
    change.redo(state);
    this.done.push(change);
  }
}

export function soilChange(before: JarState["soil"], after: JarState["soil"]): Change {
  return {
    undo: (state) => void (state.soil = before),
    redo: (state) => void (state.soil = after),
  };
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
