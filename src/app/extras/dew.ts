import { isWinter } from "../../landscape";
import { createDewView } from "../../render/dew";
import { dryItems, wetItems } from "../../render/shape";
import { createDew, dampnessOf, dewAtHour } from "../../sim/dew";
import type { Game } from "../game";
import { createMister } from "../mister";
import { NOW, RESTS, type Extra } from "./extra";

/** Drops run down the glass too quickly for fewer than 30 pictures a second. */
const DEW_FRAME_MS = 32;
/** How often the leaves dry a little, and dew settles or goes. */
const GATHER_MS = 1000;

/** The experiment "dew": a breath of water on the glass, and a mister. */
export function createDewAndMist({ canvas, camera, scene, items, state, pick, sounds, lately, look, hour }: Game): Extra {
  const { vessel } = state.soil;
  const dew = createDew(vessel, state.seed);
  const view = createDewView(vessel, dew);
  const mister = createMister({
    canvas,
    camera,
    vessel,
    items,
    dew,
    pick,
    wet: (place, seconds) => wetItems(place, seconds * 1.6),
    sprays() {
      sounds.spray();
      lately.mist();
    },
    wiped: sounds.wipe,
  });
  scene.add(mister.points);
  let onLeaves = 0;
  let gathered = -Infinity;
  let dried = performance.now();
  let since = 0;

  /** Dew follows the hour and what is in the jar. */
  const gather = () => {
    const now = look();
    // It would be frozen in the winter that a season brings. Places where it is always dry have none.
    const frozen = "leaves" in now && isWinter(now);
    const dry = now.group === "Dry places" || now.group === "Far places";
    const amount = frozen || dry ? 0 : dewAtHour(hour()) * dampnessOf(state, items.water);
    dew.settle(amount);
    onLeaves = amount * 0.5;
  };
  return {
    mister,
    ground: dew.cover,
    lit: gather,
    step({ now, seconds, awake }) {
      const misting = mister.step(seconds);
      if (now - gathered >= GATHER_MS) {
        gathered = now;
        gather();
        dryItems((now - dried) / 1000, onLeaves);
        dried = now;
      }
      since += seconds;
      if (since >= DEW_FRAME_MS / 1000 || misting) {
        view.show(dew.step(since, awake > 0));
        since = 0;
      }
      return misting ? NOW : dew.runs.length > 0 && awake > 0 ? DEW_FRAME_MS : RESTS;
    },
  };
}
