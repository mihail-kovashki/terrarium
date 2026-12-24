import { askCalm } from "../../render/calm";
import { landscapeOf, type Landscape } from "../../landscape";
import { atHour } from "../../render/daylight";
import { createPlankton } from "../../render/plankton";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** Its waves are slow, so few pictures do. Nobody looks after a while, and then it stays as it is. */
const EVERY_MS = 60;
const UNWATCHED_MS = 60_000;

/** How dark it is there at an hour. Some landscapes look the same at any hour, and nothing glows in their daylight. */
export function nightAt(look: Landscape, hour: number): number {
  const day = atHour(look, hour);
  return look.sea && day.look !== look ? day.night : 0;
}

/** The sea glows a little at night. */
export function createSeaSparkle({ state, scene, items, hour }: Game): Extra {
  const plankton = createPlankton();
  scene.add(plankton.points);
  const still = askCalm();
  let settled = false;
  /** Worked out once a minute. */
  let asked = { hour: -1, of: "", night: 0 };
  let time = 0;
  return {
    ground: () => void (settled = false),
    step({ seconds, watching, quiet }) {
      const now = Math.round(hour() * 60) / 60;
      if (now !== asked.hour || state.landscape !== asked.of) asked = { hour: now, of: state.landscape, night: nightAt(landscapeOf(state.landscape), now) };
      const night = watching ? 0 : asked.night;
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
