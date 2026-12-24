import type { Bed } from "../sim/layers";
import { beginTrail, straightened, walkTo, type Trail } from "../sim/path";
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

/** Wears a path into the ground under the hand. Going over it again wears it deeper. */
export function createTreading({ bed, age, change, moved, finish }: Options) {
  let stroke: { before: Bed; trail: Trail } | undefined;

  const settle = () => {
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
    press(at: Spot) {
      settle();
      stroke = { before: bed(), trail: beginTrail(at, age()) };
    },
    move(at: Spot | undefined) {
      if (!stroke || !at) return;
      const { before, trail } = stroke;
      const longer = walkTo(before.soil.vessel, trail, at);
      if (longer === trail) return;
      stroke.trail = longer;
      change({ ...bed(), trails: [...before.trails, longer] });
      moved((longer.places.length - trail.places.length) * 0.002, at);
    },
    cancel() {
      if (!stroke) return;
      const { before } = stroke;
      stroke = undefined;
      change(before);
    },
  };
}
