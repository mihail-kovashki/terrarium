import type * as THREE from "three";
import { isWinter, landscapeOf } from "../../landscape";
import type { ItemsView } from "../../render/items";
import { VisitorsView } from "../../render/visitors";
import { DAY_MS } from "../../sim/growth";
import type { JarState } from "../../sim/state";
import { finish } from "../../sim/surface";
import { invitingVisitors } from "../../sim/visitors";
import { askCalm } from "../../render/calm";
import { NOW, RESTS, type Extra } from "./extra";

/** Time each frame for working out who comes, in milliseconds. */
const FRAME_BUDGET = 4;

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
    step({ busy, watching }) {
      // The jar of long ago had none of today's visitors.
      view.group.visible = !watching;
      if (watching) return RESTS;
      const now = Date.now();
      let fresh = false;
      if (!shown || shown.skipped !== skipped()) {
        // They are there from the first picture. Later they may take a few frames.
        const first = !opened;
        opened = true;
        work = invite(now);
        if (first) finish(work);
        else work.next();
      }
      if (work) {
        const started = performance.now();
        let done = false;
        while (!done && performance.now() - started < FRAME_BUDGET) done = !!work.next().done;
        if (done) {
          work = undefined;
          fresh = true;
        }
      }
      // Without motion they stay where they were when the jar was opened.
      const time = ((calm.matches ? shown!.opened : now) - shown!.dawn) / 1000;
      return view.step(state, items.lying, items.inHand, time, busy || fresh, items.water) || fresh ? NOW : RESTS;
    },
  };
}
