import { landscapeOf } from "../../landscape";
import { createSpreadView, spreadsIn } from "../../render/spread";
import { DAY_MS } from "../../sim/growth";
import { spreadOf } from "../../sim/spread";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** It is looked at again this often, because it hardly ever changes. */
const LOOKS_MS = 250;
/** So much older, and it looks different. */
const STEP_MS = DAY_MS / 4;

/** The experiment "spread": from their second week on, small flowers spread over the ground around the plants. */
export function createSpread({ state, items, scene }: Game): Extra {
  const view = createSpreadView(state);
  scene.add(view.mesh);
  let looked = -Infinity;
  let known: readonly unknown[] = [];
  return {
    step({ now, watching, busy }) {
      const landscape = landscapeOf(state.landscape);
      // While something is dragged or shaped, it waits. It then settles all at once.
      if (busy || now - looked < LOOKS_MS) return RESTS;
      looked = now;
      const shows = !watching && state.soil.vessel.water === undefined && spreadsIn(landscape);
      const { drawn, lying, water } = items;
      const seen = shows ? [state.landscape, state.soil, state.layers, state.trails, water, ...drawn.flatMap(({ id, x, z, scale, lift, age }) => [id, x, z, scale, lift, Math.floor(age / STEP_MS)])] : [];
      if (seen.length === known.length && seen.every((value, i) => value === known[i])) return RESTS;
      known = seen;
      view.show(shows ? spreadOf(drawn, { ...lying.tops, soil: state.soil, layers: state.layers, trails: state.trails, water }) : [], state.soil, landscape);
      return NOW;
    },
  };
}
