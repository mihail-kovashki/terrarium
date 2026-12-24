import * as THREE from "three";
import type { ItemsView } from "../../render/items";
import { VisitorsView } from "../../render/visitors";
import type { Lately } from "../../sim/draws";
import { DAY_MS } from "../../sim/growth";
import type { SeasonName } from "../../sim/season";
import type { JarState } from "../../sim/state";
import { invitingVisitors, type Visitor } from "../../sim/visitors";
import { askCalm } from "../../render/calm";
import { keptPerJar } from "../kept";
import type { Notice } from "../notice";
import { NOW, RESTS, type Extra } from "./extra";

/** Time each frame for working out who comes, in milliseconds. */
const FRAME_BUDGET = 4;
/** The same when the jar has just been opened, so that they are there almost from the start. */
const OPENING_BUDGET = 10;
/** Where a frame takes long anyway, this share of it goes to them, or they would be a long time coming. */
const OPENING_SHARE = 0.4;
/** But never more than this, or one slow frame would make the next one slow. */
const OPENING_MOST = 16;

/** What is said the first time each comes to a jar, and why it came. Whoever has no line comes unannounced. */
const WORDS: Partial<Record<Visitor["kind"], string>> = {
  butterfly: "A butterfly has found the flowers.",
  damselfly: "A damselfly has come to the water.",
  snail: "A snail came out after the mist.",
  "glow-worm": "Glow-worms are shining in the dark moss.",
};
const greeted = keptPerJar("terrarium.greeted");
/** Time to look around before anything is said, in seconds. */
const SETTLES = 3;
/** Parts of a small body that should all be seen: to the side and up from where it sits. */
const BODY = [[0, 0.03], [-0.03, 0.02], [0.03, 0.02], [0, 0.07]] as const;
/** From here on glow-worms are easy to see. */
const NIGHT = 0.8;

/** What the game tells the visitors when what the player has built decides who comes. */
export interface Drawn {
  lately(): Lately;
  /** How dark it is, from 0 by day to 1 at night. */
  dark(): number;
  notice: Notice;
  /** Whether something else is still being shown. */
  waits(): boolean;
}

/** Midnight before a moment, on the player's own clock. */
function dawnOf(now: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Lets small creatures turn up in the jar. Who is there is decided when the jar
 * is opened, or looked at again on another day, and never while the player is
 * watching, unless they turn to another season. `skipped` is how many days a tester has jumped ahead, and `compile`
 * gets the graphics card ready to draw something without holding up the picture.
 */
export function createVisitors(state: JarState, items: ItemsView, scene: THREE.Scene, skipped: () => number, compile: (what: THREE.Object3D) => Promise<unknown>, season: () => SeasonName, drawn?: Drawn): Extra {
  const view = new VisitorsView();
  scene.add(view.group);
  const calm = askCalm();
  let shown: { dawn: number; skipped: number; season: SeasonName; opened: number } | undefined;
  let opened = false;
  let opening = true;
  let work: Generator<void> | undefined;
  /** Whether the graphics card can draw them already. */
  let ready = false;
  let guests: readonly Visitor[] = [];
  let settled = 0;
  let told = false;
  /** Takes back what was said about somebody who has left. */
  let takeBack: (() => void) | undefined;

  const ray = new THREE.Raycaster();
  /** A side from which no leaf is in the way, or the nearest side of the glass when there is none. */
  const clearSide = (at: THREE.Vector3, distance: number) => {
    const outward = Math.atan2(at.x, at.z);
    ray.near = 0;
    ray.far = distance;
    const { origin, direction } = ray.ray;
    const isClear = (polar: number, azimuth: number) =>
      BODY.every(([side, up]) => {
        origin.set(at.x + Math.cos(azimuth) * side, at.y + up, at.z - Math.sin(azimuth) * side);
        direction.setFromSphericalCoords(1, polar, azimuth);
        return !items.pick(ray);
      });
    for (const polar of [1.12, 0.8, 0.5]) {
      for (let i = 0; i < 12; i++) {
        // The nearest side first, and then further and further round on either hand.
        const azimuth = outward + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 6);
        if (isClear(polar, azimuth)) return { azimuth, polar };
      }
    }
    return { azimuth: outward, polar: 0.8 };
  };

  /** A word about someone who has not been here before. One at a time, and the others wait for another visit. */
  const greet = ({ notice, dark, lately }: Drawn): void => {
    const known = greeted.read(state.seed);
    const before = Array.isArray(known) ? (known as unknown[]) : [];
    const at = guests.findIndex(({ kind }) => WORDS[kind] && !before.includes(kind) && (kind !== "glow-worm" || dark() > NIGHT) && (kind !== "snail" || lately().misted));
    const guest = guests[at];
    if (!guest) return;
    greeted.keep(state.seed, [...before, guest.kind]);
    takeBack = notice.say(WORDS[guest.kind]!, [{ at: () => (guests[at] === guest ? view.placeOf(at) : undefined), from: clearSide, distance: 1.3 }]);
  };

  function* invite(now: number): Generator<void> {
    const dawn = dawnOf(now);
    shown = { dawn, skipped: skipped(), season: season(), opened: now };
    told = false;
    // Noon keeps the count right on days when the clocks change.
    const day = Math.floor((dawn + DAY_MS / 2 - new Date(dawn).getTimezoneOffset() * 60_000) / DAY_MS) + shown.skipped;
    const visitors = yield* invitingVisitors(state, day, now - dawn, shown.season, items.lying, items.water, drawn?.lately());
    if (visitors.length > 0) yield* view.prepare(state, items.lying);
    view.show(visitors);
    guests = visitors;
    takeBack?.();
    takeBack = undefined;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && shown && shown.dawn !== dawnOf(Date.now())) shown = undefined;
  });

  return {
    step({ busy, watching, seconds }) {
      // The jar of long ago had none of today's visitors.
      view.group.visible = !watching && ready;
      if (watching) return RESTS;
      const now = Date.now();
      let fresh = false;
      if (!shown || shown.skipped !== skipped() || shown.season !== season()) {
        work = invite(now);
        work.next();
        // The jar itself is shown first and does not wait for them.
        if (!opened) {
          opened = true;
          return NOW;
        }
      }
      if (work) {
        const budget = opening ? Math.min(Math.max(OPENING_BUDGET, seconds * 1000 * OPENING_SHARE), OPENING_MOST) : FRAME_BUDGET;
        const started = performance.now();
        let done = false;
        while (!done && performance.now() - started < budget) done = !!work.next().done;
        if (done) {
          work = undefined;
          opening = false;
          fresh = true;
          ready = false;
          // If that fails, they are simply drawn, and the first picture of them takes longer.
          compile(view.group).catch(() => {}).then(() => void (ready = true));
        }
      }
      if (drawn) {
        view.dark = drawn.dark();
        settled = work || !ready || drawn.waits() || drawn.notice.busy || busy ? 0 : settled + seconds;
        if (settled > SETTLES && !told) {
          told = true;
          greet(drawn);
        }
      }
      // Without motion they stay where they were when the jar was opened.
      const time = ((calm.matches ? shown!.opened : now) - shown!.dawn) / 1000;
      return view.step(state, items.lying, items.inHand, time, busy || fresh, items.water) || fresh ? NOW : RESTS;
    },
  };
}
