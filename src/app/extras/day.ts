import type * as THREE from "three";
import type { Landscape } from "../../landscape";
import { askCalm } from "../../render/calm";
import { atHour, type Daylight } from "../../render/daylight";
import { createFireflies } from "../../render/fireflies";
import type { ItemsView } from "../../render/items";
import { plantsIn } from "../../sim/items";
import { soilHeight } from "../../sim/soil";
import type { JarState } from "../../sim/state";
import { createHourControl } from "../hourControl";
import { RESTS, type Extra } from "./extra";

/** Fireflies drift slowly enough for about 20 pictures a second. A little less than 50, because frames never come exactly on time. */
const FIREFLIES_MS = 45;
/** Once nobody has touched the page for a minute, half as many pictures will do. After ten, the fireflies go to sleep until someone is back. */
const UNWATCHED = { after: 60_000, every: 95, asleep: 600_000 };
/** The light follows the clock in steps this far apart, which nobody can see. */
const LIGHT_MS = 1000;

export interface Day extends Extra {
  /** The hour the player sees, when the light follows it. */
  hour(): number | undefined;
  /** The hour they chose for this visit, or nothing while it is the present one. */
  chosen(): number | undefined;
  /** How dark it is, from 0 by day to 1 at night. */
  night(): number;
  /** The landscape in the light of the hour, or nothing when it stays as it was made. */
  light(look: Landscape): Daylight | undefined;
  /** Shows another hour for a while, as a film does. */
  hold(hour: number | undefined): void;
  /** Shows another hour until it is called with nothing. A film goes before it. */
  pose(hour: number | undefined): void;
  /** Moves the fireflies on. */
  fly(seconds: number): void;
}

/** The experiment "day": the light follows the hour, and fireflies come out at night. `changed` is called when the light should be shown again. Without `follows`, only a film has hours. `brought` is an hour that was chosen before this page opened. */
export function createDay(state: JarState, items: ItemsView, scene: THREE.Scene, follows: boolean, changed: () => void, brought?: number): Day {
  const control = follows ? createHourControl(changed, brought) : undefined;
  let held: number | undefined;
  let posed: number | undefined;
  const fireflies = createFireflies(
    state.soil.vessel,
    state.seed,
    { topOf: (id, target) => items.topOf(id, target), heightAt: (x, z) => Math.max(soilHeight(state.soil, x, z), items.water ?? 0) },
    askCalm().matches,
  );
  scene.add(fireflies.points);
  let dark = 0;
  let night = 0;
  let lit = performance.now();
  return {
    hour: () => control?.hour(),
    chosen: () => control?.chosen(),
    night: () => night,
    light(look) {
      const hour = held ?? posed ?? control?.hour();
      const day = hour === undefined ? undefined : atHour(look, hour);
      dark = day?.fireflies ?? 0;
      night = day?.night ?? 0;
      return day;
    },
    hold: (hour) => void (held = hour),
    pose(hour) {
      posed = hour;
      changed();
    },
    fly: (seconds) => fireflies.step(plantsIn(state), dark, seconds),
    step: ({ quiet }) => (!fireflies.out ? RESTS : quiet > UNWATCHED.after ? UNWATCHED.every : FIREFLIES_MS),
    draw({ now, quiet }, since) {
      if (follows && now - lit >= LIGHT_MS) {
        lit = now;
        changed();
      }
      fireflies.step(plantsIn(state), quiet > UNWATCHED.asleep ? 0 : dark, Math.min(since, 0.2));
    },
  };
}
