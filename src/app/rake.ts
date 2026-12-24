import type { Bed } from "../sim/layers";
import { beginFurrow, besideStones, drawTo, headingOf, type Furrow, type Spot } from "../sim/rake";

interface Options {
  bed(): Bed;
  change(bed: Bed): void;
  /** Called with how far it was drawn, and to where. */
  moved(distance: number, to: Spot): void;
  finish(before: Bed, what: string): void;
  stones(): readonly (Spot & { radius: number })[];
  /** Leaves out the furrows that later ones have covered. */
  seen(furrows: readonly Furrow[]): readonly Furrow[];
}

/** Draws lines in the sand. The rake follows the hand like something on a short string, and goes around stones. */
export function createRake({ bed, change, moved, finish, stones, seen }: Options) {
  let stroke: { before: Bed; furrow: Furrow } | undefined;

  const settle = () => {
    if (!stroke) return;
    const { before, furrow } = stroke;
    stroke = undefined;
    // A tap leaves nothing behind.
    if (furrow.length < 4) return;
    change({ ...bed(), furrows: seen(bed().furrows) });
    finish(before, "Raked");
  };

  return {
    settle,
    /** Where it is and which way it was last drawn, or undefined while it is not on the ground. */
    get shown(): { at: Spot; heading: number | undefined } | undefined {
      if (!stroke) return undefined;
      const { furrow } = stroke;
      return { at: { x: furrow.at(-2)!, z: furrow.at(-1)! }, heading: headingOf(furrow) };
    },
    press(at: Spot) {
      settle();
      const now = bed();
      stroke = { before: now, furrow: beginFurrow(besideStones(now.soil.vessel, at, stones())) };
    },
    move(at: Spot | undefined) {
      if (!stroke || !at) return;
      const { before, furrow } = stroke;
      const longer = drawTo(before.soil.vessel, furrow, at, stones());
      if (longer === furrow) return;
      stroke.furrow = longer;
      change({ ...bed(), furrows: [...before.furrows, longer] });
      moved((longer.length - furrow.length) * 0.003, { x: longer.at(-2)!, z: longer.at(-1)! });
    },
    cancel() {
      if (!stroke) return;
      const { before } = stroke;
      stroke = undefined;
      change(before);
    },
  };
}
