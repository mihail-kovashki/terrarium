import type * as THREE from "three";
import { isWinter, landscapeOf } from "../../landscape";
import type { ItemsView } from "../../render/items";
import { VisitorsView } from "../../render/visitors";
import { DAY_MS } from "../../sim/growth";
import type { JarState } from "../../sim/state";
import { invitingVisitors } from "../../sim/visitors";
import { askCalm } from "../../render/calm";
import { NOW, RESTS, type Extra } from "./extra";

/** Time each frame for working out who comes, in milliseconds. */
const FRAME_BUDGET = 4;
/** The same when the jar has just been opened, so that they are there almost from the start. */
const OPENING_BUDGET = 10;
/** Where a frame takes long anyway, this share of it goes to them, or they would be a long time coming. */
const OPENING_SHARE = 0.4;

/** Midnight before a moment, on the player's own clock. */
function dawnOf(now: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Lets small creatures turn up in the jar. Who is there is decided when the jar
 * is opened, or looked at again on another day, and never while the player is
 * watching. `skipped` is how many days a tester has jumped ahead.
 */
export function createVisitors(state: JarState, items: ItemsView, scene: THREE.Scene, skipped: () => number): Extra {
  const view = new VisitorsView();
  scene.add(view.group);
  const calm = askCalm();
  let shown: { dawn: number; skipped: number; opened: number } | undefined;
  let opened = false;
  let opening = true;
  let work: Generator<void> | undefined;

  function* invite(now: number): Generator<void> {
    const dawn = dawnOf(now);
    shown = { dawn, skipped: skipped(), opened: now };
    // Noon keeps the count right on days when the clocks change.
    const day = Math.floor((dawn + DAY_MS / 2 - new Date(dawn).getTimezoneOffset() * 60_000) / DAY_MS) + shown.skipped;
    const winter = isWinter(landscapeOf(state.landscape));
    const visitors = yield* invitingVisitors(state, day, now - dawn, winter, items.lying, items.water);
    if (visitors.length > 0) yield* view.prepare(state, items.lying);
    view.show(visitors);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && shown && shown.dawn !== dawnOf(Date.now())) shown = undefined;
  });

  return {
    step({ busy, watching, seconds }) {
      // The jar of long ago had none of today's visitors.
      view.group.visible = !watching;
      if (watching) return RESTS;
      const now = Date.now();
      let fresh = false;
      if (!shown || shown.skipped !== skipped()) {
        work = invite(now);
        work.next();
        // The jar itself is shown first and does not wait for them.
        if (!opened) {
          opened = true;
          return NOW;
        }
      }
      if (work) {
        const budget = opening ? Math.max(OPENING_BUDGET, seconds * 1000 * OPENING_SHARE) : FRAME_BUDGET;
        const started = performance.now();
        let done = false;
        while (!done && performance.now() - started < budget) done = !!work.next().done;
        if (done) {
          work = undefined;
          opening = false;
          fresh = true;
        }
      }
      // Without motion they stay where they were when the jar was opened.
      const time = ((calm.matches ? shown!.opened : now) - shown!.dawn) / 1000;
      return view.step(state, items.lying, items.inHand, time, busy || fresh, items.water) || fresh ? NOW : RESTS;
    },
  };
}
