import { createCraftView } from "../../render/craft";
import { createLeafbedView } from "../../render/leafbed";
import { goOn, HALF, sizeOf, teller, traces } from "../../sim/craft";
import { reachOf } from "../../sim/items";
import { gathered, gatherer, gatherOn } from "../../sim/leafbed";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

const LOOKS_MS = 250;

/**
 * The experiment "stories": where a mouse or a hedgehog lives, it gets on with
 * something while nobody looks. It is never seen at work, and nothing speaks
 * of it.
 */
export function createStories({ state, items, scene, changed }: Game): Extra {
  const boat = createCraftView();
  const leaves = createLeafbedView();
  scene.add(boat.group, leaves.group);
  /** How old the jar was a moment ago. The time away is added with the first frame, after this. */
  let since = state.age;
  let looked = -Infinity;
  let known: readonly unknown[] = [];

  function showBoat(): void {
    const steps = traces(state);
    const maker = steps.length > 0 ? teller(state) : undefined;
    // Where the player put something, it waits below, and moves before the next visit.
    const covered = steps.some(({ x, z }) => state.items.some((item) => item !== maker && Math.hypot(item.x - x, item.z - z) < reachOf(item) * 0.8 + HALF * sizeOf(maker ?? item) * 0.4));
    boat.show(covered || steps.some(({ by }) => by !== maker?.id) ? [] : steps, maker, state.soil, items.water);
  }

  function showLeaves(): void {
    const hedgehog = gatherer(state);
    leaves.show(gathered(state).filter(({ by }) => by === hedgehog?.id), hedgehog, state, items.water);
  }

  return {
    step({ now, watching, busy }) {
      if (watching) {
        // The jar of long ago had none of this yet.
        const shown = boat.group.visible;
        boat.group.visible = leaves.group.visible = false;
        known = [];
        return shown ? NOW : RESTS;
      }
      const away = state.age - since;
      since = state.age;
      const boatWent = goOn(state, items.water, away);
      if (gatherOn(state, items.water, away) || boatWent) {
        looked = -Infinity;
        changed();
      }
      if (busy || now - looked < LOOKS_MS) return RESTS;
      looked = now;
      const seen = [state.finds, state.soil, items.water, state.items.length, ...state.items.flatMap(({ id, x, z, scale, model }) => [id, x, z, scale, model])];
      if (seen.length === known.length && seen.every((value, i) => value === known[i])) return RESTS;
      known = seen;
      boat.group.visible = leaves.group.visible = true;
      showBoat();
      showLeaves();
      return NOW;
    },
  };
}
