import { createCraftView } from "../../render/craft";
import { reachOf } from "../../sim/items";
import { goOn, HALF, sizeOf, teller, traces } from "../../sim/craft";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

const LOOKS_MS = 250;

/**
 * The experiment "stories": where a mouse lives, it gets on with something
 * while nobody looks. It is never seen at work, and nothing speaks of it.
 */
export function createStories({ state, items, scene, changed }: Game): Extra {
  const view = createCraftView();
  scene.add(view.group);
  /** How old the jar was a moment ago. The time away is added with the first frame, after this. */
  let since = state.age;
  let looked = -Infinity;
  let known: readonly unknown[] = [];
  return {
    step({ now, watching, busy }) {
      if (watching) {
        // The jar of long ago had none of this yet.
        const shown = view.group.visible;
        view.group.visible = false;
        known = [];
        return shown ? NOW : RESTS;
      }
      const away = state.age - since;
      since = state.age;
      if (goOn(state, items.water, away)) {
        looked = -Infinity;
        changed();
      }
      if (busy || now - looked < LOOKS_MS) return RESTS;
      looked = now;
      const steps = traces(state);
      const maker = steps.length > 0 ? teller(state) : undefined;
      // Where the player put something, it waits below, and moves before the next visit.
      const covered = steps.some(({ x, z }) => state.items.some((item) => item !== maker && Math.hypot(item.x - x, item.z - z) < reachOf(item) * 0.8 + HALF * sizeOf(maker ?? item) * 0.4));
      const seen = [state.finds, state.soil, items.water, maker?.id, maker?.scale, covered];
      if (view.group.visible && seen.length === known.length && seen.every((value, i) => value === known[i])) return RESTS;
      known = seen;
      view.group.visible = true;
      view.show(covered || steps.some(({ by }) => by !== maker?.id) ? [] : steps, maker, state.soil, items.water);
      return NOW;
    },
  };
}
