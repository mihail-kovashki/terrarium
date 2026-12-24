import type { Ground, Landscape } from "../landscape";
import { blend, brightnessOf } from "./colors";
import { PATCHES } from "./groundShader";
import { ease, lerp } from "../sim/math";
import { SEASONS, type SeasonName } from "../sim/season";
import { PETALS, SUMMER, YEARS, type Turn } from "./years";

export { SEASONS, type SeasonName };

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
  /** Small flowers all over the open ground. */
  carpet: number;
  /** The colours of what blooms. */
  petals: readonly string[];
}

const LITTER = { colors: ["#8f4a2a", "#b98a48", "#6b3324"], size: 0.075, narrow: 0.6 } as const;
const SPROUTS = { color: "#6f8a45", size: 0.24, fuzzy: true } as const;
const SNOW = { color: "#c9d4e0", size: 0.5, level: true, thins: true } as const;
const FLAKES = { color: "#ffffff", count: 90, size: 0.018, from: 0.5, to: 2.2, moves: -0.11, sways: 0.05 } as const;
/** Mist where a landscape has none of its own. */
const HAZE = { from: 0.38, to: 1.3 } as const;
/** From here on it counts as winter: a step sounds like snow, and no fireflies come out. */
const SNOW_IS_HEARD = 0.3;

/** Whether the year passes there. A cave or a reef stays as it is. */
export const hasSeasons = ({ seasons }: Landscape): boolean => seasons !== undefined;

/** Where a season is in the year, which runs from 0 to 4. */
export const middleOf = (season: SeasonName): number => SEASONS.indexOf(season);

/** What the season shows there, in a few words. */
export const seasonSays = ({ seasons }: Landscape, season: SeasonName): string => (seasons ? YEARS[seasons][season].says : "");

/**
 * The season as whoever lives there feels it, when the player has picked this
 * one. Where snow always lies it is always winter, and the tropics are warm all
 * year. A winter without snow or frost is no harder than autumn elsewhere.
 */
export function seasonFelt({ seasons, ground }: Landscape, picked: SeasonName): SeasonName {
  if (!seasons) return ground.sound === "snow" ? "winter" : "summer";
  if (seasons === "tropics") return "summer";
  const { snow, frost } = YEARS[seasons][picked];
  return picked === "winter" && snow === 0 && frost === 0 ? "autumn" : picked;
}

/** From 0 by daylight to 1 where a landscape was made dim. It keeps its own dusk all year. */
const dimness = ({ backdrop }: Landscape): number => 1 - ease(0.43, 0.45, brightnessOf(typeof backdrop === "string" ? backdrop : backdrop.top));

/** The same colour, but no brighter than another. */
function dimmed(color: string, own: string, dim: number): string {
  const [bright, most] = [brightnessOf(color), brightnessOf(own)];
  return dim === 0 || bright <= most ? color : blend(color, "#000000", dim * (1 - (most / bright) ** 2.2));
}

/** Bends a landscape to a moment of the year. The landscape itself is not changed. */
export function atSeason(look: Landscape, year: number): Landscape | InSeason {
  if (!look.seasons) return look;
  const { [look.seasons]: turns } = YEARS;
  const at = ((year % 4) + 4) % 4;
  const from = turns[SEASONS[Math.floor(at)]!];
  const to = turns[SEASONS[(Math.floor(at) + 1) % 4]!];
  const t = at % 1;
  const part = (of: (turn: Turn) => number) => lerp(of(from), of(to), t);
  if (from === SUMMER && t === 0) return look;

  const dim = dimness(look);
  const tint = (value: string, of: (turn: Turn) => { color: string; share: number }) => {
    const [a, b] = [of(from), of(to)];
    return blend(blend(value, dimmed(a.color, value, dim), a.share), blend(value, dimmed(b.color, value, dim), b.share), t);
  };
  // A night sky has a colour that no daylight should wash out.
  const seen = look.backdrop;
  const behind = (end: "top" | "bottom") =>
    tint(typeof seen === "string" ? seen : seen[end], ({ backdrop }) => ({ color: backdrop[end], share: backdrop.share * (1 - 0.6 * dim) }));
  const [x, y, z] = look.light.from;
  const { ground, sky } = look;
  const flakes = part((turn) => turn.flakes);
  const frost = part((turn) => turn.frost);
  const ice = look.water?.warm ? 0 : part((turn) => turn.ice);
  const rain = Math.max(look.rain ?? 0, part((turn) => turn.rain));
  const gusts = part((turn) => turn.wind);
  const hazy = part((turn) => turn.mist.amount);
  // It only grows thicker where a landscape has some of its own.
  const mist = hazy === 0 ? undefined : look.mist
    ? { ...look.mist, amount: look.mist.amount + 0.35 * hazy }
    : { ...HAZE, color: dimmed(blend(from.mist.color, to.mist.color, (to.mist.amount * t) / hazy), typeof seen === "string" ? seen : seen.bottom, dim), amount: hazy };
  const { sounds } = t < 0.5 ? from : to;
  const heard = [...new Set([...(look.sounds ?? []).filter((sound) => !sounds.without.includes(sound)), ...sounds.add])];

  return {
    ...look,
    backdrop: { top: behind("top"), bottom: behind("bottom") },
    ...(sky?.horizon && { sky: { ...sky, horizon: { ...sky.horizon, color: tint(sky.horizon.color, ({ far }) => far) } } }),
    light: {
      // A lamp or a low sun stays what it is where it was made to be dusk.
      color: tint(look.light.color, ({ light }) => ({ color: light.color, share: light.share * (1 - 0.7 * dim) })),
      strength: look.light.strength * part(({ light }) => light.strength),
      from: [x, y * part(({ light }) => light.height), z],
    },
    fill: look.fill * part(({ fill }) => fill),
    ground: groundAt(ground, tint(ground.color, ({ soil }) => soil), part),
    ...(frost > 0 && { dusting: { color: "#cdd8e4", amount: frost } }),
    ...(ice > 0 && { ice }),
    sounds: heard,
    ...(rain > 0 && { rain }),
    ...(mist && { mist }),
    ...(gusts !== 1 && { wind: { ...look.wind, strength: (look.wind?.strength ?? 0.5) * gusts } }),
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
      carpet: part(({ strewn }) => strewn.carpet),
      petals: PETALS[look.seasons],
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
