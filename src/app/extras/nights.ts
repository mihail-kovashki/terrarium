import type { NightGlowKind } from "../../landscape";
import { landscapeOf } from "../../landscape";
import { askCalm } from "../../render/calm";
import { atHour } from "../../render/daylight";
import { createNightGlow, thingsIn, type NightGlow } from "../../render/nightGlow";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** Slow lights need few pictures. Nobody looks after a while, and then they stay as they are. */
const EVERY_MS = 60;
const UNWATCHED_MS = 60_000;
/** How often it looks whether anything in the jar has changed, in seconds. */
const LOOKS = 1.5;

/** What only the nights of a landscape have: small lights that come by themselves. */
export function createNights({ state, scene, items, hour }: Game): Extra {
  const still = askCalm();
  const made = new Map<NightGlowKind, NightGlow>();
  let shown: NightGlow | undefined;
  /** Worked out once a minute. */
  let asked = { hour: -1, of: "", night: 0 };
  let laid = "";
  let looked = Infinity;
  let time = 0;

  /** Changes whenever the lights would have to move. */
  const lies = () =>
    `${state.landscape} ${items.water} ${items.group.children.map(({ position: { x, y, z }, scale, uuid }) => [uuid, ...[x, y, z, scale.x].map((v) => v.toFixed(2))]).join()}`;
  const find = (kind: NightGlowKind) => {
    const known = made.get(kind) ?? createNightGlow(kind);
    if (!made.has(kind)) scene.add(known.points);
    made.set(kind, known);
    return known;
  };

  return {
    ground: () => void ((laid = ""), (looked = Infinity)),
    step({ seconds, watching, quiet, busy }) {
      const look = landscapeOf(state.landscape);
      const kind = look.night?.glow;
      const now = Math.round(hour() * 60) / 60;
      if (now !== asked.hour || state.landscape !== asked.of) {
        const day = atHour(look, now);
        asked = { hour: now, of: state.landscape, night: day.look === look ? 0 : day.night };
      }
      const night = watching || !kind ? 0 : asked.night;
      if (night === 0) {
        if (!shown) return RESTS;
        shown.glow(0, 0);
        shown = undefined;
        return NOW;
      }
      const glow = find(kind!);
      const isNew = glow !== shown;
      if (isNew) shown?.glow(0, 0);
      shown = glow;
      looked += seconds;
      let moved = isNew;
      if (isNew || (looked >= LOOKS && !busy)) {
        looked = 0;
        const lie = lies();
        if (lie !== laid) {
          laid = lie;
          moved = true;
          glow.settle({ soil: state.soil, water: items.water, seed: state.seed, things: thingsIn(state, items.group) });
        }
      }
      const moves = !still.matches && quiet < UNWATCHED_MS;
      if (moves) time += seconds;
      glow.glow(night, still.matches ? 0 : time);
      return moved ? NOW : moves ? EVERY_MS : RESTS;
    },
  };
}
