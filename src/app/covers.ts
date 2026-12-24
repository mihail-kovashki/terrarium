/** Something that lies over the whole page, such as the shelf. */
export interface Cover {
  readonly open: boolean;
  /** The jar is still seen under it, and goes on being drawn. */
  readonly shows?: boolean;
  /** A key was pressed while it is open, or while nothing is, because it may open with a key. Returns whether it was meant for this. */
  key(event: KeyboardEvent): boolean;
}

/** The one place that knows whether something covers the jar, and who gets the keys then. */
export function createCovers(dialog = () => document.querySelector("dialog[open]") !== null) {
  const covers: Cover[] = [];
  const top = () => covers.find(({ open }) => open);
  return {
    /** The first to be added is the first to be asked. */
    add: (...more: readonly Cover[]) => void covers.push(...more),
    /** What is open, unless it is a dialog. */
    get top() {
      return top();
    },
    /** Whether the player sees something else than the jar with its tools. */
    get open() {
      return top() !== undefined || dialog();
    },
    /** Returns whether the key is dealt with, so that nothing happens to a jar that cannot be seen. */
    key(event: KeyboardEvent): boolean {
      const held = event.metaKey || event.ctrlKey;
      const open = top();
      // A dialog closes by itself.
      if (open || dialog()) {
        if (!held) open?.key(event);
        return true;
      }
      return !held && covers.some((cover) => cover.key(event));
    },
  };
}

export type Covers = ReturnType<typeof createCovers>;
