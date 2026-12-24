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
  /** How long it takes to run out, in seconds. */
  fade: number;
}

/** Where everything is in `hand.mp3`. `assets-src/sounds/hand.sh` puts it there. */
export const STROKES: Record<Stroke, Strip> = {
  "sand poured": { from: 0, to: 8, low: 200, high: 9000, level: 0.5, lively: 0.1, fade: 0.22 },
  "soil poured": { from: 8, to: 16, low: 60, high: 5000, level: 0.5, lively: 0.1, fade: 0.16 },
  "sand raked": { from: 16, to: 24, low: 250, high: 8000, level: 0.5, lively: 0.12, fade: 0.09 },
  "soil raked": { from: 24, to: 32, low: 80, high: 5000, level: 0.5, lively: 0.12, fade: 0.09 },
  cloth: { from: 32, to: 40, low: 150, high: 7000, level: 0.5, lively: 1.2, fade: 0.08 },
};
/** Several of each, so that the same one is not heard twice in a row. */
export const TOUCHES: Record<Touch, { takes: readonly (readonly [from: number, to: number])[]; level: number }> = {
  plant: { takes: [[40, 40.7], [41, 41.7], [42, 42.7]], level: 0.5 },
  stone: { takes: [[43, 43.6], [44, 44.6]], level: 0.5 },
  spray: { takes: [[45, 45.6], [46, 46.6], [47, 47.6]], level: 0.4 },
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
