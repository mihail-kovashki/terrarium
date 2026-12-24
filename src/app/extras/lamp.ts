import { byLamp, isDarkEnough } from "../../render/lamplight";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** In seconds. It comes on softly, stays while somebody may go on, and goes out so slowly that it is hardly seen. */
const COMES = 0.9;
const STAYS = 12;
const GOES = 3.5;

/** The experiment "lamp": light to work by after dark. The jar is looked at in the dark, as before. */
export function createLamp({ atWork, relight }: Game): Extra {
  let on = 0;
  let idle = Infinity;
  let dark = false;

  return {
    shine(day) {
      dark = isDarkEnough(day);
      return byLamp(day, on);
    },
    passing: () => on > 0,
    putAway() {
      idle = Infinity;
      if (on === 0) return;
      on = 0;
      relight();
    },
    step({ seconds, watching }) {
      idle = atWork() && !watching ? 0 : idle + seconds;
      const wanted = dark && idle < STAYS;
      const next = wanted ? Math.min(on + seconds / COMES, 1) : Math.max(on - seconds / GOES, 0);
      if (next === on) return RESTS;
      on = next;
      relight();
      return NOW;
    },
  };
}
