import * as THREE from "three";
import { isWinter, type Landscape } from "../landscape";
import { isDark, shadeFor } from "./stage";
import { JAR } from "../sim/jar";
import { blend } from "./colors";
import { lerp, smooth } from "../sim/math";

/** Every landscape is lit for a jar as it is first seen. */
const FRONT = JAR.front;

/** A landscape as it looks at one hour, and what the rest of the scene needs to match it. */
export interface Daylight {
  look: Landscape;
  /** From 0 by day to 1 in the middle of the night. */
  night: number;
  /** How much of a night it is for fireflies. None come to snow, or where a landscape has glowing specks of its own. */
  fireflies: number;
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
  /** The colour behind the jar, at the top and at the bottom. */
  backdrop: { top: string; bottom: string; share: number };
  window: string;
  walls: string;
  shade: { color: string; strength: number };
  night: number;
}

/** How much of a night it is when the sun has gone and the moon has not yet come. */
const HANDOVER = 0.35;

const DAY: Omit<Mood, "hour"> = {
  light: { color: "#ffffff", share: 0, strength: 1 },
  fill: 1,
  backdrop: { top: "#ffffff", bottom: "#ffffff", share: 0 },
  window: "#ffffff",
  walls: "#ffffff",
  shade: { color: "#4a4030", strength: 1 },
  night: 0,
};

const NIGHT: Omit<Mood, "hour"> = {
  // Moonlight, from behind and to the side, so that it draws the edges of the plants.
  light: { color: "#a9c4f5", share: 0.85, strength: 1.25 },
  place: { around: 2.45, height: 0.88 },
  fill: 0.85,
  backdrop: { top: "#141f3a", bottom: "#2a3a5c", share: 0.985 },
  window: "#7f9fdc",
  walls: "#6c84b8",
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
    fill: 0.86,
    backdrop: { top: "#5a688c", bottom: "#b09aa6", share: 0.9 },
    window: "#b9c4e6",
    walls: "#8f9cc4",
    shade: { color: "#232a40", strength: 1.1 },
    night: HANDOVER,
  },
  {
    hour: 7.1,
    light: { color: "#ffe6d2", share: 0.7, strength: 0.86 },
    place: { around: 5.2, height: 0.46 },
    fill: 0.95,
    backdrop: { top: "#dfe2ea", bottom: "#f0dfd6", share: 0.7 },
    window: "#fff0e4",
    walls: "#dfe6f4",
    shade: { color: "#4a4552", strength: 0.8 },
    night: 0,
  },
  { hour: 10.5, ...DAY },
  { hour: 15.5, ...DAY },
  {
    // The sun stands low beside the jar and a little behind it, so that every edge catches it, and the sky above is cool already.
    hour: 18.2,
    light: { color: "#ffb45e", share: 0.7, strength: 2.4 },
    place: { around: 1.6, height: 0.42 },
    fill: 1.08,
    backdrop: { top: "#7d97a3", bottom: "#f3bd7c", share: 0.85 },
    window: "#ffcf96",
    walls: "#e6d3c4",
    shade: { color: "#54362c", strength: 1.15 },
    night: 0,
  },
  {
    // The last light is rose, before the blue comes.
    hour: 19.2,
    light: { color: "#ff9c78", share: 0.75, strength: 1.7 },
    place: { around: 1.75, height: 0.36 },
    fill: 1.05,
    backdrop: { top: "#5f6c94", bottom: "#ee9f86", share: 0.9 },
    window: "#f7b9a0",
    walls: "#c6b4c6",
    shade: { color: "#3b2838", strength: 1.1 },
    night: 0.1,
  },
  {
    hour: 20,
    light: { color: "#b3a8cf", share: 0.8, strength: 0.12 },
    place: { around: 2, height: 0.5 },
    fill: 0.9,
    backdrop: { top: "#3f4674", bottom: "#a07f9c", share: 0.94 },
    window: "#c4b4cf",
    walls: "#9a98b4",
    shade: { color: "#221d36", strength: 1.1 },
    night: HANDOVER,
  },
  { hour: 21.4, ...NIGHT },
];

/** How strong the light of a landscape usually is. */
const USUAL = 2.1;

/** A place made for dusk has an evening of its own, which is better there than the one for everybody. */
function moodFor(look: Landscape, mood: Mood): Mood {
  if (!look.dusk || mood.hour < 16 || mood.night >= HANDOVER) return mood;
  const { light, backdrop } = mood;
  return { ...mood, light: { ...light, share: light.share * 0.3 }, backdrop: { ...backdrop, share: backdrop.share * 0.2 } };
}

/** Bends a landscape's light to an hour of the day. The landscape itself is not changed. */
export function atHour(look: Landscape, hour: number): Daylight {
  const now = ((hour % 24) + 24) % 24;
  const next = MOODS.findIndex((mood) => mood.hour > now);
  const to = moodFor(look, MOODS[next === -1 ? 0 : next]!);
  const from = moodFor(look, MOODS.at(next === -1 ? -1 : next - 1)!);
  const gap = (to.hour - from.hour + 24) % 24;
  const part = ((now - from.hour + 24) % 24) / gap;
  const t = smooth(part);

  const own = placeOf(look);
  const a = from.place ?? own;
  const b = to.place ?? own;
  // By the time it is day again, the light has gone all the way round.
  const lap = from.place && !to.place ? Math.PI * 2 : 0;
  const around = lerp(a.around, b.around + lap, t);
  const angle = FRONT + around * own.side;
  const height = lerp(a.height, b.height, t);

  const tint = (value: string, of: (mood: Mood) => { color: string; share: number }) =>
    blend(blend(value, of(from).color, of(from).share), blend(value, of(to).color, of(to).share), t);
  const seen = look.backdrop;
  const behind = (part: "top" | "bottom") =>
    tint(typeof seen === "string" ? seen : seen[part], ({ backdrop }) => ({ color: backdrop[part], share: backdrop.share }));
  const fill = lerp(from.fill, to.fill, t);
  const walls = blend(from.walls, to.walls, t);
  /** For what has a colour of its own but no light of its own, such as mist. */
  const dim = (value: string) =>
    `#${new THREE.Color(value).multiply(new THREE.Color(walls)).multiplyScalar(fill).getHexString()}`;
  // The more of the mood's own colour, the more alike the landscapes are in strength as well.
  const strength = ({ light }: Mood) => light.strength * lerp(look.light.strength, USUAL, light.share);
  const { specks } = look;

  const night = lerp(from.night, to.night, t);
  const risen = risenAt(night);
  const mist = look.mist && mistAt(look, risen, dim);
  const lights = look.night?.lights;
  const fireflies = isWinter(look) || look.specks?.glow || look.night?.noFireflies ? 0 : night;
  const asMade = {
    room: { window: DAY.window, walls: DAY.walls },
    shade: { ...DAY.shade, color: shadeFor(look) },
  };
  // The middle of the day is the landscape as it was made.
  if (from.fill === 1 && to.fill === 1) {
    return { look, night: 0, fireflies: 0, ...asMade };
  }
  // Night, a cave or a deep wood is that at any hour, and only what comes out at night follows the clock.
  if (isDark(look) && !look.dusk && !look.daylit) return { look, night, fireflies, ...asMade };
  return {
    look: {
      ...look,
      backdrop: { top: behind("top"), bottom: behind("bottom") },
      light: {
        color: tint(look.light.color, (mood) => mood.light),
        strength: lerp(strength(from), strength(to), t),
        from: [
          Math.sin(angle) * Math.cos(height) * own.distance,
          Math.sin(height) * own.distance,
          Math.cos(angle) * Math.cos(height) * own.distance,
        ],
      },
      fill: look.fill * fill,
      sky: skyAt(look, own.side, night, { top: behind("top"), low: blend(behind("bottom"), behind("top"), 0.7) }, dim),
      ...(look.tint && {
        tint: {
          sky: lights ? blend(dim(look.tint.sky), lights.low, 0.75 * risen) : dim(look.tint.sky),
          ground: dim(look.tint.ground),
          strength: look.tint.strength,
        },
      }),
      ...(mist && { mist }),
      ...(specks && !specks.glow && { specks: { ...specks, color: dim(specks.color) } }),
    },
    night,
    fireflies,
    room: { window: blend(from.window, to.window, t), walls },
    shade: {
      color: blend(from.shade.color, to.shade.color, t),
      strength: lerp(from.shade.strength, to.shade.strength, t),
    },
  };
}

/** How far the moon is up, from 0 to 1. */
const risenAt = (night: number) => Math.max((night - HANDOVER) / (1 - HANDOVER), 0);

/** Mist in the light of the hour. Where a night has a mist of its own, it sinks to that as the moon comes. */
function mistAt({ mist, night }: Landscape, risen: number, dim: (value: string) => string): Landscape["mist"] {
  const color = dim(mist!.color);
  const low = night?.mist;
  if (!low || risen === 0) return { ...mist!, color };
  const between = (part: "amount" | "from" | "to") => lerp(mist![part], low[part], risen);
  return { color: blend(color, low.color, risen), amount: between("amount"), from: between("from"), to: between("to") };
}

/** The moon stands where its light comes from, so it is seen from the front at the edge of a wide window. */
const MOON = { across: (Math.PI - NIGHT.place!.around) / (Math.PI * 2) / 0.16, up: 0.8, size: 0.045, color: "#cfdcf5", halo: 0.085 };
const STARS = 0.4;

/** What is far away: the horizon sinks into the dark, and a sun gives way to stars and a moon. */
function skyAt({ sky, night: own }: Landscape, side: number, night: number, behind: { top: string; low: string }, dim: (value: string) => string): Landscape["sky"] {
  // Until dusk any sun of the landscape's own fades, and after it the moon comes.
  const dusk = Math.min(night / HANDOVER, 1);
  const risen = risenAt(night);
  const { horizon, moon: sun, stars = 0 } = sky ?? {};
  const moon =
    risen > 0
      ? { x: MOON.across * side, y: MOON.up, size: MOON.size, halo: MOON.halo, color: blend(behind.top, MOON.color, risen) }
      : sun && { ...sun, size: sun.size * (1 - dusk), color: blend(sun.color, behind.low, dusk) };
  return {
    ...sky,
    ...(horizon && {
      horizon: {
        ...horizon,
        // Hills with houses on them stand out darker, or their windows would hang in the air.
        color: blend(blend(dim(horizon.color), behind.low, 0.5 * dusk), "#0c1424", own?.windows ? 0.75 * dusk : 0),
      },
    }),
    ...(moon && { moon }),
    stars: Math.max(stars, STARS * risen),
    ...(own?.lights && risen > 0 && { lights: { ...own.lights, strength: own.lights.strength * risen } }),
    ...(own?.windows && dusk > 0 && { windows: own.windows * dusk }),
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
