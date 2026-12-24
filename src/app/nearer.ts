import { clamp, lerp } from "../sim/math";
import type { View } from "../sim/state";
import type { Vessel } from "../sim/vessel";
import type { OrbitCamera } from "../render/camera";

/** With this many things in it a jar is still nearly empty, and with this many it is seen from the usual place again. */
const FEW = 6;
const MANY = 14;
/** How near the first things are seen at most, as a part of the usual distance. */
const NEAR = 0.82;
/** So many seconds it takes to get there. Nobody has to notice. */
const SECONDS = 5;

/** Where a vessel is seen from with so many things in it, and never closer than `closest`, so that all of it stays in the picture. */
export function placeFor({ view }: Pick<Vessel, "view">, things: number, closest = 0): View {
  const near = clamp(closest, NEAR, 1);
  const far = things === 0 ? 1 : clamp((things - FEW) / (MANY - FEW));
  return { ...view, distance: view.distance * lerp(near, 1, far) };
}

const same = (a: View, b: View): boolean =>
  Math.abs(a.distance - b.distance) + Math.abs(a.polar - b.polar) + Math.abs(a.azimuth - b.azimuth) +
    Math.abs(a.at.x - b.at.x) + Math.abs(a.at.y - b.at.y) + Math.abs(a.at.z - b.at.z) < 0.01;

interface Options {
  orbit: Pick<OrbitCamera, "view" | "travel" | "stay" | "closest">;
  vessel: Pick<Vessel, "view">;
  /** How many things are in the jar. */
  things(): number;
  /** The distance that this browser remembers bringing the jar's view to, so that one the player chose is never taken for it. */
  remembered: { read(): unknown; keep(distance: number): void };
}

/**
 * Comes a little closer to a jar that was begun empty, so that the first few
 * things in it don't look lost, and draws back as it fills. As soon as the
 * player looks from anywhere else, the view is theirs and this never moves it again.
 */
export function createNearer({ orbit, vessel, things, remembered }: Options) {
  const now = orbit.view();
  let count = things();
  const { view: usual } = vessel;
  const brought = remembered.read();
  // A jar that was opened with things in it is only followed when this had brought the view there.
  const ours = same(now, { ...usual, distance: now.distance }) && (count === 0 ? same(now, usual) : typeof brought === "number" && Math.abs(now.distance - brought) < 1e-3);
  /** Where it was last left. Undefined once the player has chosen a place of their own. */
  let left: View | undefined = ours ? now : undefined;
  let goal = now;
  /** Seconds until it is there. */
  let going = 0;

  return {
    /** The player turns or zooms, or goes to a place of their own. */
    leave: () => void (left = undefined),
    /** `free` while nothing is in hand and nothing else moves the view. */
    step(seconds: number, free: boolean): void {
      if (!left) return;
      if (!free) {
        if (going === 0) return;
        // Something is in hand now, and the ground under it should stand still.
        orbit.stay();
        going = 0;
        left = orbit.view();
        remembered.keep(left.distance);
        return;
      }
      if (going > 0) {
        going = Math.max(going - seconds, 0);
        // The way may end a frame later than it is counted here.
        if (going > 0) return;
        left = goal;
        remembered.keep(goal.distance);
        return;
      }
      // Bars that come and go below change how close it could be. Only the jar itself moves it.
      if (things() === count && same(left, goal)) return;
      count = things();
      goal = placeFor(vessel, count, orbit.closest());
      if (same(left, goal)) return;
      if (!same(orbit.view(), left)) return void (left = undefined);
      orbit.travel(goal, SECONDS);
      going = SECONDS + 0.3;
    },
  };
}
