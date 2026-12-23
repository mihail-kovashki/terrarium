import type { ItemsView } from "../render/items";
import { trimPlant } from "../sim/growth";
import { arrangedChange, arrangementOf, type Arrangement, type Change } from "../sim/history";
import { isPlant, placementOf, SCALE, tiltedUp, tiltOf, type Item, type Placement, type Tilt } from "../sim/items";
import type { JarState } from "../sim/state";

interface Options {
  state: JarState;
  view: ItemsView;
  chosen(): readonly Item[];
  record(change: Change): void;
  changed(): void;
}

/**
 * Changes to whatever is chosen, one thing or several. Any number of changes
 * between `begin` and `finish` make up a single step to undo.
 */
export function createEdit({ view, chosen, record, changed }: Options) {
  let before: Arrangement | undefined;
  let waiting: number | undefined;

  const finish = () => {
    window.clearTimeout(waiting);
    if (!before) return;
    const was = before;
    before = undefined;
    const items = chosen().filter(({ id }) => was.has(id));
    const change = items.length === was.size ? arrangedChange(was, arrangementOf(items)) : undefined;
    if (change) record(change);
  };

  /** Moves the chosen things, if there is room for them. */
  const place = (next: (item: Item) => Partial<Placement>): boolean => {
    const items = chosen();
    if (items.length === 0) return false;
    const places = new Map(items.map((item) => [item.id, { ...placementOf(item), ...next(item) }]));
    if (items.length === 1) {
      const [item] = items as [Item];
      const found = view.placeInJar(item, places.get(item.id)!);
      if (found) Object.assign(item, found);
      return !!found;
    }
    if (!view.placeTogether(items, places)) return false;
    for (const item of items) Object.assign(item, places.get(item.id));
    return true;
  };
  /** Goes as far as there is room. */
  const attempt = (next: (part: number) => (item: Item) => Partial<Placement>) => {
    const done = [1, 0.5, 0.25].some((part) => place(next(part)));
    if (done) changed();
    return done;
  };

  const middle = () => {
    const items = chosen();
    const sum = (of: (item: Item) => number) => items.reduce((total, item) => total + of(item), 0) / items.length;
    return { x: sum(({ x }) => x), z: sum(({ z }) => z) };
  };

  return {
    get busy() {
      return before !== undefined;
    },
    begin() {
      finish();
      before = arrangementOf(chosen());
    },
    finish,
    /** For keys: presses in quick succession become one step. */
    brief(change: () => void) {
      window.clearTimeout(waiting);
      before ??= arrangementOf(chosen());
      change();
      waiting = window.setTimeout(finish, 700);
    },

    move: (dx: number, dz: number) => attempt((part) => ({ x, z }) => ({ x: x + dx * part, z: z + dz * part })),
    /** Several things turn around the middle between them. */
    turn(angle: number) {
      const { x, z } = middle();
      return attempt((part) => (item) => {
        const [cos, sin] = [Math.cos(angle * part), Math.sin(angle * part)];
        const [dx, dz] = [item.x - x, item.z - z];
        return { turn: item.turn + angle * part, x: x + dx * cos + dz * sin, z: z + dz * cos - dx * sin };
      });
    },
    grow(factor: number) {
      const { x, z } = middle();
      const items = chosen();
      // Together they stop at the first that can't get any bigger or smaller.
      const least = Math.max(...items.map(({ scale }) => SCALE.smallest / scale));
      const most = Math.min(...items.map(({ scale }) => SCALE.largest / scale));
      return attempt((part) => {
        const by = Math.min(Math.max(factor ** part, least), most);
        return (item) => ({
          scale: Math.min(Math.max(item.scale * by, SCALE.smallest), SCALE.largest),
          x: x + (item.x - x) * by,
          z: z + (item.z - z) * by,
        });
      });
    },
    lift: (by: number) => attempt((part) => ({ lift }) => ({ lift: lift + by * part })),
    /** Tips things over, by angles in the jar and not in the thing's own directions. */
    tip(dx: number, dz: number) {
      const angle = Math.hypot(dx, dz);
      if (angle < 1e-9) return false;
      return attempt((part) => (item) => {
        const [cos, sin] = [Math.cos(item.turn), Math.sin(item.turn)];
        const [x, z] = [(dx * cos - dz * sin) / angle, (dx * sin + dz * cos) / angle];
        return { tilt: tiltOf(tipped(tiltedUp(view.tiltNow(item)), x, z, angle * part)) };
      });
    },
    /** Sets anything about the chosen things to an exact value. */
    set: (values: Partial<Placement>) => attempt(() => () => values),
    /** Lets things lie as they would by themselves again. */
    rest: () => attempt(() => () => ({ tilt: null, lift: 0 })),
    /** Trims the chosen plants, or lets them grow back when the amount is negative. */
    trim(amount: number) {
      for (const item of chosen()) if (isPlant(item.kind)) trimPlant(item, amount);
      changed();
    },
    tiltOf: (item: Item): Tilt => view.tiltNow(item),
  };
}

/** A direction turned by an angle towards (x, z), as when pushing over the top of something. */
function tipped(
  [ux, uy, uz]: readonly [number, number, number],
  x: number,
  z: number,
  angle: number,
): [number, number, number] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  // The axis lies flat, at right angles to the push.
  const [ax, az] = [z, -x];
  const along = (ax * ux + az * uz) * (1 - cos);
  return [
    ux * cos - az * uy * sin + ax * along,
    uy * cos + (az * ux - ax * uz) * sin,
    uz * cos + ax * uy * sin + az * along,
  ];
}

export type Edit = ReturnType<typeof createEdit>;
