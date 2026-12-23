import * as THREE from "three";
import type { Ground, Landscape, PlaceSound } from "../landscape";

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonName = (typeof SEASONS)[number];

/** How a season shows on what grows in the jar. Each runs from 0 to 1. */
export interface Leaves {
  /** Young and bright, as new leaves are. */
  fresh: number;
  /** Turned to gold, russet or crimson, each kind to its own. */
  turned: number;
  /** Pale and quiet for the winter. */
  quiet: number;
  /** Moss is at its deepest when it is cold and wet. */
  deep: number;
}

/** A landscape as it looks at one moment of the year. */
export interface InSeason extends Landscape {
  leaves: Leaves;
  /** What the season itself lays on the ground, from 0 to 1. */
  strewn: Strewn;
}

export interface Strewn {
  leaves: number;
  /** Leaves come down from the trees, but go where they lie, under the snow. */
  falls: boolean;
  flowers: number;
  mushrooms: number;
}

/**
 * One season. It bends the landscape's own look as an hour of the day does: a
 * colour is mixed in by `share`, and strengths are multiplied. Summer changes
 * nothing, because that is how every landscape was made.
 */
interface Turn {
  light: { color: string; share: number; strength: number; /** How high it stands, compared to summer. */ height: number };
  fill: number;
  backdrop: { top: string; bottom: string; share: number };
  /** What is far away. */
  far: { color: string; share: number };
  /** Wet ground is darker. */
  soil: { color: string; share: number };
  litter: number;
  sprouts: number;
  snow: number;
  frost: number;
  flakes: number;
  /** A thin skin on open water. */
  ice: number;
  leaves: Leaves;
  strewn: Omit<Strewn, "falls">;
  /** What is heard there, besides or instead of what always is. */
  sounds: { add: readonly PlaceSound[]; without: readonly PlaceSound[] };
}

const SUMMER: Turn = {
  light: { color: "#ffffff", share: 0, strength: 1, height: 1 },
  fill: 1,
  backdrop: { top: "#ffffff", bottom: "#ffffff", share: 0 },
  far: { color: "#ffffff", share: 0 },
  soil: { color: "#ffffff", share: 0 },
  litter: 0,
  sprouts: 0,
  snow: 0,
  frost: 0,
  flakes: 0,
  ice: 0,
  leaves: { fresh: 0, turned: 0, quiet: 0, deep: 0 },
  strewn: { leaves: 0, flowers: 0, mushrooms: 0 },
  sounds: { add: [], without: [] },
};

const YEAR: Record<SeasonName, Turn> = {
  spring: {
    ...SUMMER,
    light: { color: "#fff6e4", share: 0.6, strength: 1.12, height: 0.86 },
    fill: 1.08,
    backdrop: { top: "#d6e2dc", bottom: "#e9ecd6", share: 0.7 },
    far: { color: "#b9cba6", share: 0.6 },
    sprouts: 0.42,
    leaves: { fresh: 0.8, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 1, mushrooms: 0 },
    sounds: { add: ["birds"], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    light: { color: "#ffc98a", share: 0.75, strength: 1.3, height: 0.6 },
    fill: 0.88,
    backdrop: { top: "#dccfb6", bottom: "#ecd5ab", share: 0.85 },
    far: { color: "#c0a077", share: 0.75 },
    soil: { color: "#33241b", share: 0.4 },
    litter: 0.5,
    leaves: { fresh: 0, turned: 1, quiet: 0, deep: 0.45 },
    strewn: { leaves: 1, flowers: 0, mushrooms: 1 },
    sounds: { add: ["leaves"], without: ["crickets"] },
  },
  winter: {
    ...SUMMER,
    light: { color: "#e8eef8", share: 0.8, strength: 0.92, height: 0.62 },
    fill: 1.22,
    backdrop: { top: "#c3ccd4", bottom: "#e2e4e4", share: 0.9 },
    far: { color: "#a3b0b8", share: 0.8 },
    soil: { color: "#2f2724", share: 0.4 },
    litter: 0.07,
    snow: 0.76,
    frost: 0.2,
    flakes: 1,
    ice: 1,
    leaves: { fresh: 0, turned: 0.75, quiet: 1, deep: 0.8 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 0 },
    sounds: { add: ["wind"], without: ["crickets", "birds", "leaves"] },
  },
};

const LITTER = { colors: ["#8f4a2a", "#b98a48", "#6b3324"], size: 0.075, narrow: 0.6 } as const;
const SPROUTS = { color: "#6f8a45", size: 0.24, fuzzy: true } as const;
const SNOW = { color: "#c9d4e0", size: 0.5, level: true, thins: true } as const;
const FLAKES = { color: "#ffffff", count: 90, size: 0.018, from: 0.5, to: 2.2, moves: -0.11, sways: 0.05 } as const;
/** From here on it counts as winter: a step sounds like snow, and no fireflies come out. */
const SNOW_IS_HEARD = 0.3;
/** The ground shows at most this many patches. */
const PATCHES = 3;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: string, b: string, t: number) =>
  t <= 0 ? a : t >= 1 ? b : `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Whether the year passes there. A cave or a reef stays as it is. */
export const hasSeasons = ({ seasons }: Landscape): boolean => seasons === true;

/** Where a season is in the year, which runs from 0 to 4. */
export const middleOf = (season: SeasonName): number => SEASONS.indexOf(season);

/** Bends a landscape to a moment of the year. The landscape itself is not changed. */
export function atSeason(look: Landscape, year: number): Landscape | InSeason {
  if (!hasSeasons(look)) return look;
  const at = ((year % 4) + 4) % 4;
  const from = YEAR[SEASONS[Math.floor(at)]!];
  const to = YEAR[SEASONS[(Math.floor(at) + 1) % 4]!];
  const t = at % 1;
  const part = (of: (turn: Turn) => number) => mix(of(from), of(to), t);
  if (from === SUMMER && t === 0) return look;

  const tint = (value: string, of: (turn: Turn) => { color: string; share: number }) =>
    blend(blend(value, of(from).color, of(from).share), blend(value, of(to).color, of(to).share), t);
  const seen = look.backdrop;
  const behind = (end: "top" | "bottom") =>
    tint(typeof seen === "string" ? seen : seen[end], ({ backdrop }) => ({ color: backdrop[end], share: backdrop.share }));
  const [x, y, z] = look.light.from;
  const { ground, sky } = look;
  const flakes = part((turn) => turn.flakes);
  const frost = part((turn) => turn.frost);
  const ice = part((turn) => turn.ice);
  const { sounds } = t < 0.5 ? from : to;
  const heard = [...new Set([...(look.sounds ?? []).filter((sound) => !sounds.without.includes(sound)), ...sounds.add])];

  return {
    ...look,
    backdrop: { top: behind("top"), bottom: behind("bottom") },
    ...(sky?.horizon && { sky: { ...sky, horizon: { ...sky.horizon, color: tint(sky.horizon.color, ({ far }) => far) } } }),
    light: {
      color: tint(look.light.color, ({ light }) => light),
      strength: look.light.strength * part(({ light }) => light.strength),
      from: [x, y * part(({ light }) => light.height), z],
    },
    fill: look.fill * part(({ fill }) => fill),
    ground: groundAt(ground, tint(ground.color, ({ soil }) => soil), part),
    ...(frost > 0 && { dusting: { color: "#cdd8e4", amount: frost } }),
    ...(ice > 0 && { ice }),
    sounds: heard,
    ...(flakes > 0 && { specks: { ...FLAKES, size: FLAKES.size * flakes } }),
    leaves: {
      fresh: part(({ leaves }) => leaves.fresh),
      turned: part(({ leaves }) => leaves.turned),
      quiet: part(({ leaves }) => leaves.quiet),
      deep: part(({ leaves }) => leaves.deep),
    },
    strewn: {
      leaves: part(({ strewn }) => strewn.leaves),
      falls: at <= 2,
      flowers: part(({ strewn }) => strewn.flowers),
      mushrooms: part(({ strewn }) => strewn.mushrooms),
    },
  };
}

function groundAt(ground: Ground, color: string, part: (of: (turn: Turn) => number) => number): Ground {
  const [litter, sprouts, snow] = [part((turn) => turn.litter), part((turn) => turn.sprouts), part((turn) => turn.snow)];
  const own = ground.patches ?? [];
  const added = [
    // Only where nothing of the ground's own has to make room for them, or it would come and go with the thaw.
    ...(sprouts > 0 && own.length + 2 <= PATCHES ? [{ ...SPROUTS, amount: sprouts }] : []),
    ...(snow > 0 ? [{ ...SNOW, amount: snow }] : []),
  ];
  return {
    ...ground,
    color,
    ...(snow > SNOW_IS_HEARD && { sound: "snow" as const }),
    ...(litter > 0 && { litter: { ...LITTER, ...ground.litter, amount: Math.max(ground.litter?.amount ?? 0, litter) } }),
    patches: [...own.slice(0, PATCHES - added.length), ...added],
  };
}
