import { JAR } from "../sim/jar";
import { clamp, lerp, smooth } from "../sim/math";
import type { Daylight } from "./daylight";

/** A small lamp beside the jar, warm, in front and above, so that whoever works sees what they are doing. */
const LAMP = { color: "#ffd3a0", strength: 1.75, around: 0.75, height: 0.95 };
/** The moon has gone out by this part of the way, and only then does the lamp come on. So nobody sees the shadows turn. */
const SWAP = 0.3;
/** It lights a little of the room as well. */
const ROOM = 1.12;
/** Greens get some of their colour back, but lanterns stay lit and it stays night. */
const NIGHT = 0.5;
/** A sea glows by itself and is blue because it is dark. There the lamp only shows what is in the hand. */
const BY_THE_SEA = 0.45;
/** From here on it is dark enough for a lamp. That is just before eight in the evening, when the sun has gone. */
const DARK = 0.3;

export const isDarkEnough = ({ night }: Pick<Daylight, "night">): boolean => night >= DARK;

/**
 * An hour of the night with the lamp on by so much, from 0 to 1. What is behind the jar stays as dark as it was,
 * and what glows in it goes on glowing.
 */
export function byLamp(day: Daylight, on: number): Daylight {
  if (on <= 0) return day;
  const { look } = day;
  const [x, y, z] = look.light.from;
  const distance = Math.hypot(x, y, z);
  // On the other side of the moon, so that both draw the same thing differently.
  const side = Math.sin(Math.atan2(x, z) - JAR.front) < 0 ? 1 : -1;
  const angle = JAR.front + LAMP.around * side;
  const up = smooth(clamp((on - SWAP) / (1 - SWAP))) * (look.sea ? BY_THE_SEA : 1);
  const light =
    on < SWAP
      ? { ...look.light, strength: look.light.strength * (1 - on / SWAP) }
      : {
          color: LAMP.color,
          strength: LAMP.strength * up,
          from: [Math.sin(angle) * Math.cos(LAMP.height) * distance, Math.sin(LAMP.height) * distance, Math.cos(angle) * Math.cos(LAMP.height) * distance] as const,
        };
  return {
    ...day,
    look: { ...look, light, fill: look.fill * lerp(1, ROOM, up) },
    night: Math.min(day.night, lerp(day.night, NIGHT, up)),
  };
}
