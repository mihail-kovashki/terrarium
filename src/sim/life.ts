import { MATURE_MS } from "./growth";
import { isPlant, type Item } from "./items";

/**
 * A jar's life so far, from its first plant to now. Every plant's age says when
 * it was planted, so nothing more has to be remembered. Rocks and wood have no
 * age, and are there from the start.
 */
export interface Life {
  /** Everything as it was at a point from 0, before the first plant, to 1, which is now. */
  at(part: number): Item[];
}

/** Undefined when nothing has grown yet. */
export function lifeOf(items: readonly Item[]): Life | undefined {
  // How long ago each stretch began and ended in which some plant was growing.
  const stretches = items
    .filter(({ kind, age }) => isPlant(kind) && age > 0)
    .map(({ age }) => ({ from: age, to: Math.max(age - MATURE_MS, 0) }))
    .sort((a, b) => b.from - a.from);
  if (stretches.length === 0) return undefined;
  // Quiet years in between are left out, because nothing would move in them.
  const busy: { from: number; to: number }[] = [];
  for (const { from, to } of stretches) {
    const last = busy.at(-1);
    if (last && from >= last.to) last.to = Math.min(last.to, to);
    else busy.push({ from, to });
  }
  const length = busy.reduce((sum, { from, to }) => sum + from - to, 0);

  /** How long ago a point in this life was. */
  const ago = (part: number): number => {
    if (part >= 1) return 0;
    let left = Math.max(part, 0) * length;
    for (const { from, to } of busy) {
      if (left <= from - to) return from - left;
      left -= from - to;
    }
    return 0;
  };

  return {
    at(part) {
      const before = ago(part);
      return items.flatMap((item) => {
        if (!isPlant(item.kind)) return item;
        const age = item.age - before;
        return age < 0 || (age === 0 && before > 0) ? [] : { ...item, age };
      });
    },
  };
}
