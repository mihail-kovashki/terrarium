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
