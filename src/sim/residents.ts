import type { ItemKind } from "./items";
import { SPECIES } from "./species";

/** What somebody looks for at an hour of the day. */
export type Errand = "light" | "door" | "flower";

interface Doing {
  model: string;
  /** Where it likes to do that, if there is such a place in the jar. Otherwise it stays at home. */
  at?: Errand;
  /** From this hour until the other, through midnight if need be. */
  from: number;
  to: number;
}

const HEDGEHOG: readonly Doing[] = [
  { model: "ornament-hedgehog-asleep", from: 6, to: 18 },
  { model: "ornament-hedgehog-lantern", at: "door", from: 18, to: 6 },
];
const MOUSE: readonly Doing[] = [
  { model: "ornament-mouse-scarf", from: 7, to: 17 },
  { model: "ornament-mouse-reading", at: "light", from: 17, to: 7 },
];
// In a dry place it keeps out of the worst heat.
const TORTOISE: readonly Doing[] = [
  { model: "ornament-tortoise-looking", from: 7, to: 12 },
  { model: "ornament-tortoise-resting", from: 12, to: 15 },
  { model: "ornament-tortoise-looking", at: "flower", from: 15, to: 19 },
  { model: "ornament-tortoise-resting", from: 19, to: 7 },
];

/**
 * What the small figures are found doing, by the hour, for each way in which
 * the player can put them down. Every pose has to suit the spot that was chosen
 * for another. So a mouse at its tea stays on its chair, and a frog fishes only
 * where it was put down fishing. Under its leaf it may have no water before it.
 */
const DAYS: Readonly<Record<string, readonly Doing[]>> = {
  "ornament-hedgehog-asleep": HEDGEHOG,
  "ornament-hedgehog-lantern": HEDGEHOG,
  "ornament-mouse-scarf": MOUSE,
  "ornament-mouse-reading": MOUSE,
  "ornament-tortoise-looking": TORTOISE,
  "ornament-tortoise-resting": TORTOISE,
  // Away from the sun at noon, and asleep on its feet at night.
  "ornament-frog-fishing": [
    { model: "ornament-frog-fishing", from: 5, to: 11 },
    { model: "ornament-frog-umbrella", from: 11, to: 16 },
    { model: "ornament-frog-fishing", from: 16, to: 21 },
    { model: "ornament-frog-umbrella", from: 21, to: 5 },
  ],
};

const dayOf = (model: string | null): readonly Doing[] => (model !== null && Object.hasOwn(DAYS, model) ? DAYS[model]! : []);

/** Everything that a figure put down like this may be found doing. Nothing for what always stands as it is. */
export const posesOf = (model: string | null): string[] => [...new Set(dayOf(model).map((one) => one.model))];

/** What it does at this hour, from 0 up to 24. */
export const doingAt = (model: string | null, hour: number): Doing | undefined =>
  dayOf(model).find(({ from, to }) => (from < to ? hour >= from && hour < to : hour >= from || hour < to));

export const foundAt = (model: string | null, hour: number): string | undefined => doingAt(model, hour)?.model;

/** Who is up and about, and could go and look at something. */
const ABOUT: ReadonlySet<string> = new Set(["ornament-hedgehog-lantern", "ornament-mouse-scarf", "ornament-tortoise-looking"]);
export const isAbout = (model: string | undefined): boolean => model !== undefined && ABOUT.has(model);

/** What draws somebody there, the most first. */
const DRAWN: Readonly<Record<Errand, readonly RegExp[]>> = {
  light: [/^ornament-(lantern|campfire|lights)-/, /^ornament-hedgehog-lantern$/, /^ornament-(door|cottage|tent)-/],
  door: [/^ornament-(door|cottage)-/, /^ornament-(tent|signpost|gate|windmill)-/, /^ornament-(bridge|well|bench|arch)-/],
  flower: [],
};

/** How much something draws somebody who looks for this, or 0 when it is nothing to them. */
export function drawOf(errand: Errand, { kind, model }: { kind: ItemKind; model: string | null }): number {
  if (errand === "flower") return SPECIES.get(kind)?.group === "flowers" ? 1 : 0;
  const { length } = DRAWN[errand];
  const rank = DRAWN[errand].findIndex((one) => one.test(model ?? ""));
  return rank === -1 ? 0 : length - rank;
}
