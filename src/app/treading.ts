import type { Bed } from "../sim/layers";
import { beginTrail, straightened, turnIn, walkTo, wipeTrails, type Trail } from "../sim/path";
import type { Spot } from "../sim/rake";

interface Options {
  bed(): Bed;
  /** How old the jar is. */
  age(): number;
  change(bed: Bed): void;
  /** Called with how far the feet went, and to where. */
  moved(distance: number, to: Spot): void;
  finish(before: Bed, what: string): void;
}

/** Wiping takes away the paths whose middle is this near, so that one next to them stays. */
const WIPES = 0.09;
/** Half of that, so that nothing is jumped over when the hand is quick. */
const BETWEEN = 0.045;
/** A walk of fewer places than this doesn't become a step of its own when it turns back. */
const A_WALK = 8;

/**
 * Wears a path into the ground under the hand. Going over it again wears it
 * deeper, and each way there or back is a step to undo.
 */
export function createTreading({ bed, age, change, moved, finish }: Options) {
  let stroke: { before: Bed; trail: Trail } | undefined;
  let wiping: { before: Bed; at: Spot } | undefined;

  const wipeAt = (spot: Spot) => {
    const now = bed();
    const trails = wipeTrails(now.trails, { ...spot, reach: WIPES });
    if (trails === now.trails) return;
    change({ ...now, trails });
    moved(BETWEEN, spot);
  };

  const settle = () => {
    if (wiping) {
      const { before } = wiping;
      wiping = undefined;
      if (bed().trails !== before.trails) finish(before, "Wiped a path away");
    }
    if (!stroke) return;
    const { before, trail } = stroke;
    stroke = undefined;
    // A tap leaves nothing behind.
    if (trail.places.length < 4) return;
    change({ ...bed(), trails: [...before.trails, straightened(trail)] });
    finish(before, "Trod a path");
  };

  return {
    settle,
    press(at: Spot, wipes = false) {
      settle();
      if (wipes) {
        wiping = { before: bed(), at };
        return wipeAt(at);
      }
      stroke = { before: bed(), trail: beginTrail(at, age()) };
    },
    move(at: Spot | undefined) {
      if (wiping && at) {
        const from = wiping.at;
        const steps = Math.max(Math.ceil(Math.hypot(at.x - from.x, at.z - from.z) / BETWEEN), 1);
        for (let i = 1; i <= steps; i++) wipeAt({ x: from.x + ((at.x - from.x) * i) / steps, z: from.z + ((at.z - from.z) * i) / steps });
        wiping.at = at;
      }
      if (!stroke || !at) return;
      const { before, trail } = stroke;
      const longer = walkTo(before.soil.vessel, trail, at);
      if (longer === trail) return;
      stroke.trail = longer;
      change({ ...bed(), trails: [...before.trails, longer] });
      moved((longer.places.length - trail.places.length) * 0.002, at);
      // The last places before these were looked at with too few behind them.
      const turn = turnIn(longer, Math.max(trail.places.length / 2 - 2, A_WALK));
      if (turn !== undefined) {
        const { places } = longer;
        stroke.trail = { ...longer, places: places.slice(0, turn * 2 + 2) };
        settle();
        const back = { at: longer.at, places: places.slice(turn * 2) };
        stroke = { before: bed(), trail: back };
        change({ ...bed(), trails: [...bed().trails, back] });
      }
    },
    cancel() {
      if (wiping) {
        const { before } = wiping;
        wiping = undefined;
        change(before);
      }
      if (!stroke) return;
      const { before } = stroke;
      stroke = undefined;
      change(before);
    },
  };
}
