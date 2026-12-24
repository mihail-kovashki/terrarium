import { shapesLike } from "./models";
import type { ItemsView } from "../render/items";
import { trimPlant } from "../sim/growth";
import { arrangedChange, arrangementOf, type Arrangement, type Change } from "../sim/history";
import { isPlant, placementOf, SCALE, tiltedUp, tiltOf, type Item, type Placement, type Tilt } from "../sim/items";
import type { Cut } from "../sim/shapes/cut";
import { deriveSeed } from "../sim/random";
import type { JarState } from "../sim/state";

interface Options {
  state: JarState;
  view: ItemsView;
  chosen(): readonly Item[];
  /** Called with what was done to them, such as "Turned". */
  record(change: Change, what: string, items: readonly Item[]): void;
  changed(): void;
  /** Fetches models that may not be here yet. */
  fetch(models: readonly string[]): Promise<void>;
}

/**
 * Changes to whatever is chosen, one thing or several. Any number of changes
 * between `begin` and `finish` make up a single step to undo.
 */
export function createEdit({ state, view, chosen, record, changed, fetch }: Options) {
  let before: Arrangement | undefined;
  let waiting: number | undefined;
  let what = "";

  const finish = () => {
    window.clearTimeout(waiting);
    if (!before) return;
    const was = before;
    before = undefined;
    // By now others may be chosen, and some may be gone. Whatever is left was changed all the same.
    const items = state.items.filter(({ id }) => was.has(id));
    const change = arrangedChange(new Map(items.map(({ id }) => [id, was.get(id)!])), arrangementOf(items));
    if (change) record(change, what || "Changed", items);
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
    const found = view.placeTogether(items, places);
    for (const item of items) Object.assign(item, found?.get(item.id));
    return !!found;
  };
  /** Goes as far as there is room. */
  const attempt = (name: string, next: (part: number) => (item: Item) => Partial<Placement>) => {
    what ||= name;
    const done = [1, 0.5, 0.25].some((part) => place(next(part)));
    if (done) changed();
    return done;
  };

  const middle = () => {
    const items = chosen();
    const sum = (of: (item: Item) => number) => items.reduce((total, item) => total + of(item), 0) / items.length;
    return { x: sum(({ x }) => x), z: sum(({ z }) => z) };
  };

  /** Makes the chosen things into others in the same places, if there is room for them. */
  const swap = async (name: string, models: readonly string[], next: (item: Item) => void): Promise<void> => {
    const now = chosen();
    await fetch(models);
    // Something else was chosen or done meanwhile.
    if (chosen().length !== now.length || chosen().some((item, i) => item !== now[i])) return;
    finish();
    what = name;
    before = arrangementOf(now);
    now.forEach(next);
    view.refresh(state);
    // The new one may be larger, and has to fit where the old one was.
    if (!place(() => ({}))) {
      for (const item of now) {
        const { seed, model } = before.get(item.id)!;
        Object.assign(item, { seed, model });
      }
      view.refresh(state);
    }
    changed();
    finish();
  };

  return {
    get busy() {
      return before !== undefined;
    },
    /** What is being done to the chosen things, once it has begun. */
    get doing() {
      return before && what;
    },
    /** What is done after this is called by its name in the list of steps, unless one is given. */
    begin(name = "") {
      finish();
      what = name;
      before = arrangementOf(chosen());
    },
    finish,
    /** For keys: presses in quick succession become one step. */
    brief(change: () => void) {
      window.clearTimeout(waiting);
      if (!before) what = "";
      before ??= arrangementOf(chosen());
      change();
      waiting = window.setTimeout(finish, 700);
    },

    move: (dx: number, dz: number) => attempt("Moved", (part) => ({ x, z }) => ({ x: x + dx * part, z: z + dz * part })),
    /** Several things turn around the middle between them. */
    turn(angle: number) {
      const { x, z } = middle();
      return attempt("Turned", (part) => (item) => {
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
      return attempt("Resized", (part) => {
        const by = Math.min(Math.max(factor ** part, least), most);
        return (item) => ({
          scale: Math.min(Math.max(item.scale * by, SCALE.smallest), SCALE.largest),
          x: x + (item.x - x) * by,
          z: z + (item.z - z) * by,
        });
      });
    },
    lift: (by: number) => attempt("Lifted", (part) => ({ lift }) => ({ lift: lift + by * part })),
    /** Tips things over, by angles in the jar and not in the thing's own directions. */
    tip(dx: number, dz: number) {
      const angle = Math.hypot(dx, dz);
      if (angle < 1e-9) return false;
      return attempt("Tilted", (part) => (item) => {
        const [cos, sin] = [Math.cos(item.turn), Math.sin(item.turn)];
        const [x, z] = [(dx * cos - dz * sin) / angle, (dx * sin + dz * cos) / angle];
        return { tilt: tiltOf(tipped(tiltedUp(view.tiltNow(item)), x, z, angle * part)) };
      });
    },
    /** Gives each of the chosen things a place of its own, worked out from where they all are. */
    arrange(name: string, places: (items: readonly Item[]) => readonly Partial<Placement>[]) {
      this.begin(name);
      const items = chosen();
      const next = places(items);
      const done = attempt(name, (part) => (item) => {
        const to = next[items.indexOf(item)] ?? {};
        return {
          ...to,
          ...(to.x !== undefined && { x: item.x + (to.x - item.x) * part }),
          ...(to.z !== undefined && { z: item.z + (to.z - item.z) * part }),
        };
      });
      finish();
      return done;
    },
    /** Sets anything about the chosen things to an exact value. */
    set: (values: Partial<Placement>) => attempt("Adjusted", () => () => values),
    /** Lets things lie as they would by themselves again. */
    rest: () => attempt("Let rest", () => () => ({ tilt: null, lift: 0 })),
    /** Trims the chosen plants, or lets them grow back when the amount is negative. */
    trim(amount: number) {
      what ||= "Trimmed";
      for (const item of chosen()) if (isPlant(item.kind)) trimPlant(item, amount);
      changed();
    },
    /** Keeps the chosen plants to a shape, or lets them grow as they like. */
    cut(cut: Cut | null) {
      what ||= cut ? "Cut" : "Let grow";
      for (const item of chosen()) if (isPlant(item.kind)) item.cut = cut;
      changed();
    },
    /** Lets moss grow over the chosen rocks and wood. */
    moss(amount: number) {
      what ||= "Mossed";
      for (const item of chosen()) if (!isPlant(item.kind)) item.moss = Math.min(Math.max(item.moss + amount, 0), 1);
      changed();
    },
    /** Swaps the chosen things for others of their kind, in the same places. */
    another() {
      const siblings = (item: Item) => shapesLike(item.model).map(({ model }) => model);
      return swap("Swapped", chosen().flatMap(siblings), (item) => {
        const models = siblings(item);
        item.seed = deriveSeed(item.seed, 3);
        if (models.length > 0) item.model = models[(models.indexOf(item.model!) + 1) % models.length]!;
      });
    },
    /** Gives the chosen thing exactly this shape. Everything else about it stays. */
    shape: (model: string) => swap("Reshaped", [model], (item) => void (item.model = model)),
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
