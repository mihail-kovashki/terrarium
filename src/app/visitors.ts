import { isWinter, landscapeOf } from "../landscape";
import type { ItemsView } from "../render/items";
import { VisitorsView } from "../render/visitors";
import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";
import { visitorsOf } from "../sim/visitors";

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
export function createVisitors(state: JarState, items: ItemsView, skipped: () => number) {
  const view = new VisitorsView();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let shown: { dawn: number; skipped: number; opened: number } | undefined;

  const invite = (now: number) => {
    const dawn = dawnOf(now);
    shown = { dawn, skipped: skipped(), opened: now };
    // Noon keeps the count right on days when the clocks change.
    const day = Math.floor((dawn + DAY_MS / 2 - new Date(dawn).getTimezoneOffset() * 60_000) / DAY_MS) + shown.skipped;
    view.show(visitorsOf(state, day, now - dawn, isWinter(landscapeOf(state.landscape))));
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && shown && shown.dawn !== dawnOf(Date.now())) shown = undefined;
  });

  return {
    group: view.group,
    /** Returns whether the picture has to be drawn for them. */
    step(now: number, stirred: boolean): boolean {
      let fresh = false;
      if (!shown || shown.skipped !== skipped()) {
        invite(now);
        fresh = true;
      }
      // Without motion they stay where they were when the jar was opened.
      const time = ((calm.matches ? shown!.opened : now) - shown!.dawn) / 1000;
      return view.step(state, items.lying, items.inHand, time, stirred || fresh) || fresh;
    },
  };
}
