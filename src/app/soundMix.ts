import { isWinter, type Landscape, type LandscapeGroup } from "../landscape";
import type { InSeason } from "../render/seasons";
import { isAlwaysNight } from "../render/stage";
import { ease } from "../sim/math";

/** Everything a place can sound like. Each is made once, and a landscape is a mix of a few. */
export const LAYERS = [
  "wind", "leaves", "waves", "stream", "waterfall", "rain", "underwater", "drips",
  "birds", "bees", "grasshoppers", "crickets", "frogs", "owl",
] as const;
export type Layer = (typeof LAYERS)[number];

export interface Mix {
  /** How much there is of each, from 0 to 1. */
  layers: Record<Layer, number>;
  /** How much comes back from walls or from far away, from 0 to 1. */
  echo: number;
}

/** What is there without a landscape saying so. Creatures come only where something grows. */
const USUAL: Record<LandscapeGroup, Partial<Record<Layer, number>>> = {
  "Woods": { wind: 0.2, leaves: 0.6, birds: 0.7, owl: 1, crickets: 0.3 },
  "Mountains and moors": { wind: 0.5, birds: 0.35, crickets: 0.3 },
  "Meadows and gardens": { wind: 0.25, leaves: 0.15, birds: 0.6, bees: 1, crickets: 0.6, owl: 0.5 },
  "Dry places": { wind: 0.4, grasshoppers: 0.6, crickets: 0.7 },
  "Coasts": { wind: 0.4 },
  "Water": { wind: 0.2, leaves: 0.2, birds: 0.6, frogs: 1, crickets: 0.4 },
  "Winter": { wind: 0.5 },
  "Night": { wind: 0.2, crickets: 0.4, owl: 0.7 },
  "Far places": { wind: 0.5 },
  "Imagined": { wind: 0.25 },
  "Storybook": { wind: 0.2, birds: 0.4, crickets: 0.4, frogs: 1, owl: 0.5 },
};

/** From 0 to 1 and back during a part of the day, which may go past midnight. Coming and going take an hour and a half. */
function during(hour: number, from: number, to: number): number {
  const length = (to - from + 24) % 24;
  const since = (hour - from + 24) % 24;
  return Math.min(ease(0, 1.5, since), 1 - ease(length - 1.5, length, since));
}

/** How much is heard of what keeps to an hour. The birds are loudest at dawn, and sing once more before the evening. */
const HOURS: Partial<Record<Layer, (hour: number) => number>> = {
  birds: (hour) => 0.45 * during(hour, 4.2, 20.8) + 0.55 * during(hour, 4.2, 9) + 0.3 * during(hour, 16.5, 20.8),
  bees: (hour) => during(hour, 9, 18),
  grasshoppers: (hour) => during(hour, 10, 19.5),
  crickets: (hour) => during(hour, 18.8, 5),
  frogs: (hour) => during(hour, 19.5, 4),
  owl: (hour) => during(hour, 20.8, 5),
  // The air is quieter when the sun is gone.
  wind: (hour) => 0.65 + 0.35 * during(hour, 8, 20),
  leaves: (hour) => 0.5 + 0.5 * during(hour, 8, 20),
};
const LIVING = ["birds", "bees", "grasshoppers", "crickets", "frogs", "owl"] as const;
/** The hour in a place whose light stays as it was made. */
const [BY_DAY, BY_NIGHT] = [10.5, 23];

/** What a landscape sounds like now. Whatever it names itself is heard most. Until something has `grown` there, no creature calls. Its season has already changed what it names. */
export function mixOf(look: Landscape, { hour, water, grown = true }: { hour?: number | undefined; water: boolean; grown?: boolean }): Mix {
  const layers = Object.fromEntries(LAYERS.map((layer) => [layer, 0])) as Mix["layers"];
  const named = new Set<Layer>(look.sounds);
  if (named.has("underwater")) return { layers: { ...layers, underwater: 1 }, echo: 0.3 };

  const { indoors } = look;
  const frozen = isWinter(look);
  if (indoors !== "cave") Object.assign(layers, USUAL[look.group]);
  for (const layer of named) layers[layer] = 1;
  // Crickets that a landscape names are the evening's. By day, others sing there.
  if (named.has("crickets")) layers.grasshoppers = Math.max(layers.grasshoppers, 0.8);
  // Beside a waterfall, nobody hears the brook that feeds it.
  if (look.brook && !named.has("waterfall")) layers.stream = Math.max(layers.stream, 0.8);
  layers.rain = Math.max(layers.rain, look.rain ?? 0);
  if (indoors === "cave") layers.drips = 1;
  // Nor do frogs sit in a hot spring.
  if (!water || look.group === "Coasts" || look.water?.warm) layers.frogs = 0;
  for (const caller of look.night?.calls ?? []) layers[caller] = Math.max(layers[caller], 0.6);

  const { strength = 0.5 } = look.wind ?? {};
  layers.wind *= Math.min(0.4 + strength * 0.8, 1.2);
  layers.leaves *= Math.min(0.5 + strength, 1.2);
  // On the moon there is no air to hear anything through.
  if (strength === 0) layers.wind = layers.leaves = 0;

  // It is always night where a landscape is dark by itself, unless it is only shady, as a wood is.
  const shady = look.group === "Woods" || named.has("birds");
  const now = isAlwaysNight(look) && !shady ? BY_NIGHT : (hour ?? BY_DAY);
  for (const layer of LAYERS) layers[layer] *= HOURS[layer]?.(now) ?? 1;

  const season = "leaves" in look ? (look as InSeason).leaves : undefined;
  for (const layer of LIVING) {
    if (frozen || !grown) layers[layer] = 0;
    else if (season) layers[layer] *= 1 - 0.6 * season.turned;
    // It is hardly to be heard over rain or through a window.
    layers[layer] *= (1 - 0.8 * layers.rain) * (indoors === "room" ? 0.4 : 1);
  }
  if (season && !frozen) layers.birds *= 1 + 0.3 * season.fresh;
  if (indoors === "room") layers.wind *= 0.4;
  // Snow swallows sound, and ice covers the water.
  if (frozen) layers.leaves = 0;
  for (const layer of ["stream", "waterfall"] as const) layers[layer] *= 1 - 0.5 * (look.ice ?? 0);

  for (const layer of LAYERS) layers[layer] = Math.min(Math.max(layers[layer], 0), 1);
  return { layers, echo: indoors === "cave" ? 1 : frozen ? 0.1 : look.group === "Woods" || look.group === "Mountains and moors" ? 0.45 : 0.25 };
}
