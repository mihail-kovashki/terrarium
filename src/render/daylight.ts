import * as THREE from "three";
import type { Landscape } from "../landscape";
import { FRONT } from "../sim/terrain";

/** A landscape as it looks at one hour, and what the rest of the scene needs to match it. */
export interface Daylight {
  look: Landscape;
  /** From 0 by day to 1 in the middle of the night. */
  night: number;
  /** What colours the window and the rest of the room that the glass reflects. White is by day. */
  room: { window: string; walls: string };
  /** The shadow on the table. */
  shade: { color: string; strength: number };
}

/**
 * One moment of the day. Everything bends the landscape's own light: a colour is
 * mixed in by `share`, and strengths are multiplied. The middle of the day changes
 * nothing.
 */
interface Mood {
  hour: number;
  light: { color: string; share: number; strength: number };
  /**
   * Where the light stands, in radians from the front, towards the side that the
   * landscape's own light comes from. It goes round once a day. Without it, the
   * landscape decides.
   */
  place?: { around: number; height: number };
  fill: number;
  backdrop: { color: string; share: number };
  window: string;
  walls: string;
  shade: { color: string; strength: number };
  night: number;
}

const DAY: Omit<Mood, "hour"> = {
  light: { color: "#ffffff", share: 0, strength: 1 },
  fill: 1,
  backdrop: { color: "#ffffff", share: 0 },
  window: "#ffffff",
  walls: "#ffffff",
  shade: { color: "#4a4030", strength: 1 },
  night: 0,
};

const NIGHT: Omit<Mood, "hour"> = {
  // Moonlight, from behind and to the side, so that it draws the edges of the plants.
  light: { color: "#9dbcf2", share: 0.88, strength: 0.72 },
  place: { around: 2.45, height: 0.88 },
  fill: 0.62,
  backdrop: { color: "#1d2a45", share: 0.94 },
  window: "#7f9fdc",
  walls: "#5b78b4",
  shade: { color: "#070d1d", strength: 1.7 },
  night: 1,
};

/**
 * The sun hands over to the moon while there is almost no direct light, so that
 * nobody sees the shadows turn.
 */
const MOODS: readonly Mood[] = [
  { hour: 4.8, ...NIGHT, place: { around: 3.0, height: 0.7 } },
  {
    hour: 5.9,
    light: { color: "#c3c6e6", share: 0.8, strength: 0.12 },
    place: { around: 4.4, height: 0.5 },
    fill: 0.68,
    backdrop: { color: "#77819c", share: 0.85 },
    window: "#b9c4e6",
    walls: "#8f9cc4",
    shade: { color: "#232a40", strength: 1.1 },
    night: 0.35,
  },
  {
    hour: 7.1,
    light: { color: "#ffe6d2", share: 0.7, strength: 0.86 },
    place: { around: 5.2, height: 0.46 },
    fill: 0.95,
    backdrop: { color: "#e6e0e2", share: 0.62 },
    window: "#fff0e4",
    walls: "#dfe6f4",
    shade: { color: "#4a4552", strength: 0.8 },
    night: 0,
  },
  { hour: 10.5, ...DAY },
  { hour: 15.5, ...DAY },
  {
    hour: 18.4,
    light: { color: "#ffb566", share: 0.75, strength: 1.2 },
    place: { around: 1.25, height: 0.42 },
    fill: 0.72,
    backdrop: { color: "#e2b283", share: 0.72 },
    window: "#ffc98f",
    walls: "#dcc0b4",
    shade: { color: "#54362c", strength: 1.25 },
    night: 0,
  },
  {
    hour: 20,
    light: { color: "#a99bd6", share: 0.8, strength: 0.12 },
    place: { around: 1.8, height: 0.5 },
    fill: 0.68,
    backdrop: { color: "#6b6585", share: 0.88 },
    window: "#b9a6d8",
    walls: "#8d88bb",
    shade: { color: "#221d36", strength: 1.1 },
    night: 0.35,
  },
  { hour: 21.4, ...NIGHT },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: string, b: string, t: number) =>
  t === 0 ? a : t === 1 ? b : `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** The hour on the player's own clock, from 0 up to 24. */
export const hourOf = (date: Date): number =>
  date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

/** Bends a landscape's light to an hour of the day. The landscape itself is not changed. */
export function atHour(look: Landscape, hour: number): Daylight {
  const now = ((hour % 24) + 24) % 24;
  const next = MOODS.findIndex((mood) => mood.hour > now);
  const to = MOODS[next === -1 ? 0 : next]!;
  const from = MOODS.at(next === -1 ? -1 : next - 1)!;
  const gap = (to.hour - from.hour + 24) % 24;
  const part = ((now - from.hour + 24) % 24) / gap;
  const t = part * part * (3 - 2 * part);

  const own = placeOf(look);
  const a = from.place ?? own;
  const b = to.place ?? own;
  // By the time it is day again, the light has gone all the way round.
  const lap = from.place && !to.place ? Math.PI * 2 : 0;
  const around = mix(a.around, b.around + lap, t);
  const angle = FRONT + around * own.side;
  const height = mix(a.height, b.height, t);

  const tint = (value: string, of: (mood: Mood) => { color: string; share: number }) =>
    blend(blend(value, of(from).color, of(from).share), blend(value, of(to).color, of(to).share), t);
  const still = from.place === undefined && to.place === undefined;

  return {
    look: {
      ...look,
      backdrop: tint(look.backdrop, (mood) => mood.backdrop),
      light: {
        color: tint(look.light.color, (mood) => mood.light),
        strength: look.light.strength * mix(from.light.strength, to.light.strength, t),
        from: still
          ? look.light.from
          : [
              Math.sin(angle) * Math.cos(height) * own.distance,
              Math.sin(height) * own.distance,
              Math.cos(angle) * Math.cos(height) * own.distance,
            ],
      },
      fill: look.fill * mix(from.fill, to.fill, t),
    },
    night: mix(from.night, to.night, t),
    room: { window: blend(from.window, to.window, t), walls: blend(from.walls, to.walls, t) },
    shade: {
      color: blend(from.shade.color, to.shade.color, t),
      strength: mix(from.shade.strength, to.shade.strength, t),
    },
  };
}

/** Where a landscape's own light stands, seen from the front of the jar. */
function placeOf({ light }: Landscape) {
  const [x, y, z] = light.from;
  const distance = Math.hypot(x, y, z);
  const turned = Math.atan2(x, z) - FRONT;
  const around = Math.atan2(Math.sin(turned), Math.cos(turned));
  return { side: around < 0 ? -1 : 1, around: Math.abs(around), height: Math.asin(y / distance), distance };
}
