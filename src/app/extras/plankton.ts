import { askCalm } from "../../render/calm";
import { createPlankton } from "../../render/plankton";
import { landscapeOf } from "../../landscape";
import { darkAt } from "../evening";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** Its waves are slow, so few pictures do. Nobody looks after a while, and then it stays as it is. */
const EVERY_MS = 60;
const UNWATCHED_MS = 60_000;

/** The sea glows a little at night. */
export function createSeaSparkle({ state, scene, items, hour }: Game): Extra {
  const plankton = createPlankton();
  scene.add(plankton.points);
  const still = askCalm();
  let settled = false;
  let time = 0;
  return {
    ground: () => void (settled = false),
    step({ seconds, watching, quiet }) {
      const night = !watching && landscapeOf(state.landscape).sea ? darkAt(hour()) : 0;
      const was = plankton.points.visible;
      if (night === 0 && !was) return RESTS;
      if (!settled) {
        settled = true;
        plankton.settle(state.soil, items.water, state.seed);
      }
      const moves = !still.matches && quiet < UNWATCHED_MS;
      if (moves) time += seconds;
      plankton.glow(night, time);
      if (plankton.points.visible !== was) return NOW;
      return moves ? EVERY_MS : RESTS;
    },
  };
}
