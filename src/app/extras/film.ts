import { landscapeOf } from "../../landscape";
import { atHour } from "../../render/daylight";
import { atSeason, hasSeasons } from "../../render/seasons";
import type { JarState } from "../../sim/state";
import type { Filmed } from "../filmBar";
import type { Look } from "../look";
import type { PlaceSounds } from "./sounds";
import type { Day } from "./day";
import type { Fish } from "./fish";
import type { Seasons } from "./seasons";

interface Options {
  state: JarState;
  look: Look;
  day: Day;
  seasons: Seasons;
  fish: Fish | undefined;
  /** What the place sounds like, where it can be heard. */
  place: PlaceSounds | undefined;
  /** Whether the player has sound on. */
  audible(): boolean;
  /** Whether the film is heard now instead of the place. */
  aside(on: boolean): void;
  /** How far everything that drifts has come outside the film, in seconds. */
  drift(): number;
  /** Moves everything that drifts, falls or sways to where it is at this time. */
  stir(time: number): void;
}

export interface Filming extends Filmed {
  /** Whether a film is being made. Everything else then waits, and goes on from where it was. */
  readonly on: boolean;
}

/** The experiment "film": shows the jar at other moments while it is being filmed. */
export function createFilming({ state, look, day, seasons, fish, place, audible, aside, drift, stir }: Options): Filming {
  let on = false;
  let clock = 0;
  return {
    get on() {
      return on;
    },
    shows(name) {
      if (name === "year") return hasSeasons(landscapeOf(state.landscape));
      // Some places are dark at any hour.
      return name === "turn" || atHour(look.now, 0).look !== look.now;
    },
    audible,
    aside,
    heard: place && (({ hour, year }) => place.at(year === undefined ? look.now : atSeason(landscapeOf(state.landscape), year), hour)),
    show({ hour, year }, seconds) {
      clock = (on ? clock : drift()) + seconds;
      const first = !on;
      on = true;
      day.hold(hour);
      seasons.hold(year);
      if (year !== undefined) look.show();
      else if (hour !== undefined || first) look.showLight();
      stir(clock);
      day.fly(seconds);
      fish?.swim(seconds);
    },
    rest() {
      on = false;
      day.hold(undefined);
      seasons.hold(undefined);
      look.show();
      stir(drift());
    },
  };
}
