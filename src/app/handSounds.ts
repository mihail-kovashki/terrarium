import type { GroundSound } from "../landscape";
import { OWN_GROUND } from "../sim/layers";
import { materialOf } from "../materials";
import { loadRecording } from "./recordings";

/** What a hand tool does to the ground, and what lies there. */
export interface Handled {
  tool: "rake" | "spoon" | "pours";
  /** The name of the material. */
  on: string;
}

/** A sound that lasts for as long as the hand moves. */
export type Stroke = "sand poured" | "soil poured" | "sand raked" | "soil raked" | "cloth";
/** A sound that happens once. */
export type Touch = "plant" | "stone" | "spray";

/** A part of `hand.mp3`, in seconds, and how it is played. */
export interface Strip {
  from: number;
  to: number;
  /** The least and the most that is let through, in hertz. A quick hand sounds brighter than a slow one. */
  low: number;
  high: number;
  level: number;
  /** The speed at which it is at about two thirds. */
  lively: number;
  /** Without news for this long the hand has stopped. A rake that is drawn slowly tells of itself less often. In seconds. */
  hold?: number;
  /** How long it takes to run out, in seconds. */
  fade: number;
}

/** Where everything is in `hand.mp3`. `assets-src/sounds/hand.py` puts it there. */
export const STROKES: Record<Stroke, Strip> = {
  "sand poured": { from: 0.1, to: 7.68, low: 160, high: 9000, level: 0.07, lively: 0.1, fade: 0.2 },
  "soil poured": { from: 7.88, to: 13.76, low: 90, high: 5000, level: 0.085, lively: 0.1, fade: 0.14 },
  "sand raked": { from: 13.96, to: 20.66, low: 600, high: 8000, level: 0.07, lively: 0.12, hold: 0.2, fade: 0.08 },
  "soil raked": { from: 20.86, to: 27.06, low: 200, high: 5000, level: 0.08, lively: 0.12, hold: 0.2, fade: 0.08 },
  cloth: { from: 27.26, to: 29.18, low: 200, high: 3500, level: 0.05, lively: 1.2, fade: 0.07 },
};
/** Several of each, so that the same one is not heard twice in a row. */
export const TOUCHES: Record<Touch, { takes: readonly (readonly [from: number, to: number])[]; level: number }> = {
  plant: { takes: [[29.382, 29.802], [30.002, 30.422], [30.622, 31.042], [31.242, 31.662], [31.862, 32.282]], level: 0.2 },
  stone: { takes: [[32.482, 32.892], [33.092, 33.332], [33.532, 33.792]], level: 0.4 },
  spray: { takes: [[33.992, 34.372], [34.572, 34.852], [35.052, 35.402], [35.602, 36.032], [36.232, 36.632]], level: 0.06 },
};

/** The recording that fits, or undefined where the sound made in code is closer. */
export function strokeOf({ tool, on }: Handled, ground: GroundSound): Stroke | undefined {
  const { kind, name } = materialOf(on);
  const grains = on === OWN_GROUND ? ground : kind !== "grains" ? undefined : name.includes("sand") ? "sand" : "soil";
  if (grains !== "sand" && grains !== "soil") return undefined;
  return `${grains} ${tool === "rake" ? "raked" : "poured"}`;
}

/** Real sounds for what the hand does. They are fetched once somebody is about to hear them. */
export function createHandSounds() {
  let buffer: AudioBuffer | undefined;
  const last = new Map<Touch, number>();
  return {
    load(context: BaseAudioContext) {
      loadRecording(context, "hand").then((loaded) => (buffer = loaded), (error: unknown) => console.warn("A sound could not be loaded", error));
    },
    /** Undefined until it has been fetched. */
    get buffer() {
      return buffer;
    },
    /** Another take than the last time. */
    take(touch: Touch) {
      const { takes, level } = TOUCHES[touch];
      const before = last.get(touch) ?? -1;
      const next = before < 0 ? Math.floor(Math.random() * takes.length) : (before + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length;
      last.set(touch, next);
      const [from, to] = takes[next]!;
      return { from, seconds: to - from, level };
    },
  };
}
