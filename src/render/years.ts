import type { Climate, PlaceSound } from "../landscape";
import type { Leaves, SeasonName, Strewn } from "./seasons";

/**
 * One season. It bends the landscape's own look as an hour of the day does: a
 * colour is mixed in by `share`, and strengths are multiplied. Summer changes
 * nothing, because that is how every landscape was made.
 */
export interface Turn {
  /** What there is to see, in a few words for the player. Nothing in summer, when all is as it was made. */
  says: string;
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
  /** On the outside of the glass, from 0 to 1, besides what the landscape has. */
  rain: number;
  mist: { color: string; amount: number };
  /** How much stronger the wind is than in summer. */
  wind: number;
  leaves: Leaves;
  strewn: Omit<Strewn, "falls" | "petals">;
  /** What is heard there, besides or instead of what always is. */
  sounds: { add: readonly PlaceSound[]; without: readonly PlaceSound[] };
}

export const SUMMER: Turn = {
  says: "",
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
  rain: 0,
  mist: { color: "#ffffff", amount: 0 },
  wind: 1,
  leaves: { fresh: 0, turned: 0, quiet: 0, deep: 0 },
  strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0 },
  sounds: { add: [], without: [] },
};

type Year = Record<SeasonName, Turn>;

const WOODLAND: Year = {
  spring: {
    ...SUMMER,
    says: "Young leaves and wood anemones",
    light: { color: "#fff6e4", share: 0.6, strength: 1.12, height: 0.86 },
    fill: 1.08,
    backdrop: { top: "#d6e2dc", bottom: "#e9ecd6", share: 0.7 },
    far: { color: "#b9cba6", share: 0.6 },
    sprouts: 0.42,
    leaves: { fresh: 0.8, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 1, mushrooms: 0, carpet: 0 },
    sounds: { add: ["birds"], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    says: "Leaves turn and fall",
    light: { color: "#ffc98a", share: 0.75, strength: 1.3, height: 0.6 },
    fill: 0.88,
    backdrop: { top: "#dccfb6", bottom: "#ecd5ab", share: 0.85 },
    far: { color: "#c0a077", share: 0.75 },
    soil: { color: "#33241b", share: 0.4 },
    litter: 0.5,
    leaves: { fresh: 0, turned: 1, quiet: 0, deep: 0.45 },
    strewn: { leaves: 1, flowers: 0, mushrooms: 1, carpet: 0 },
    sounds: { add: ["leaves"], without: ["crickets"] },
  },
  winter: {
    ...SUMMER,
    says: "Snow, and ice on still water",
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
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0 },
    sounds: { add: ["wind"], without: ["crickets", "birds", "leaves"] },
  },
};

/** Open land with grass: more flowers, hardly a fallen leaf, and in winter dry stalks above the snow. */
const MEADOW: Year = {
  ...WOODLAND,
  spring: {
    ...WOODLAND.spring,
    says: "Fresh grass, full of small flowers",
    backdrop: { top: "#cfe0e2", bottom: "#eef0dc", share: 0.6 },
    strewn: { leaves: 0, flowers: 1, mushrooms: 0, carpet: 0.7 },
  },
  autumn: {
    ...WOODLAND.autumn,
    says: "Golden grass and low sun",
    backdrop: { top: "#d8cdb8", bottom: "#efdcb4", share: 0.75 },
    litter: 0.12,
    mist: { color: "#f0e2c8", amount: 0.3 },
    strewn: { leaves: 0.25, flowers: 0, mushrooms: 0.4, carpet: 0 },
  },
  winter: { ...WOODLAND.winter, says: "Snow, and dry stalks above it", snow: 0.66 },
};

/** Bare heights: the snow comes early and goes late, and there are no trees to lose their leaves. */
const HEIGHTS: Year = {
  spring: {
    ...WOODLAND.spring,
    says: "The last snow melts between the first flowers",
    light: { color: "#f6f8ff", share: 0.5, strength: 1.1, height: 0.9 },
    backdrop: { top: "#c3d6e4", bottom: "#e9f0ee", share: 0.6 },
    far: { color: "#b4c4cc", share: 0.5 },
    sprouts: 0,
    snow: 0.24,
    leaves: { fresh: 0.6, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 0.8, mushrooms: 0, carpet: 0.25 },
    sounds: { add: ["birds"], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...WOODLAND.autumn,
    says: "Russet slopes and mist",
    light: { color: "#ffc58c", share: 0.65, strength: 1.2, height: 0.62 },
    backdrop: { top: "#b9bfc4", bottom: "#e8d3b4", share: 0.7 },
    far: { color: "#a58a72", share: 0.7 },
    litter: 0,
    mist: { color: "#e6dfd6", amount: 0.55 },
    wind: 1.3,
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0 },
    sounds: { add: ["wind"], without: ["crickets", "birds"] },
  },
  winter: {
    ...WOODLAND.winter,
    says: "Deep snow and a hard, clear light",
    light: { color: "#dfeaff", share: 0.75, strength: 1.08, height: 0.6 },
    backdrop: { top: "#a9bccf", bottom: "#e6ecf0", share: 0.8 },
    litter: 0,
    snow: 0.9,
    frost: 0.32,
    wind: 1.3,
  },
};

/** Olives and lavender: it is green when it rains, and that is in winter. */
const MILD: Year = {
  spring: {
    ...SUMMER,
    says: "Green after the winter rain, and in flower",
    light: { color: "#fff8ea", share: 0.5, strength: 1.05, height: 0.9 },
    fill: 1.08,
    backdrop: { top: "#bcd3de", bottom: "#eef0e2", share: 0.55 },
    far: { color: "#a9bd9c", share: 0.5 },
    soil: { color: "#4b3a2a", share: 0.2 },
    sprouts: 0.5,
    leaves: { fresh: 0.7, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 0.6, mushrooms: 0, carpet: 0.8 },
    sounds: { add: ["birds"], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    says: "Vines turn, and the light grows long",
    light: { color: "#ffc27c", share: 0.7, strength: 1.2, height: 0.55 },
    fill: 0.92,
    backdrop: { top: "#d5c4b4", bottom: "#f2d7ab", share: 0.7 },
    far: { color: "#b99a7c", share: 0.6 },
    litter: 0.05,
    leaves: { fresh: 0, turned: 0.9, quiet: 0, deep: 0.2 },
    strewn: { leaves: 0.35, flowers: 0, mushrooms: 0, carpet: 0 },
    sounds: { add: ["leaves"], without: ["crickets"] },
  },
  winter: {
    ...SUMMER,
    says: "Rain, green grass and no snow",
    light: { color: "#e6ecf2", share: 0.7, strength: 0.72, height: 0.6 },
    fill: 1.12,
    backdrop: { top: "#a3aeb6", bottom: "#d5d9d8", share: 0.75 },
    far: { color: "#8b989c", share: 0.6 },
    soil: { color: "#352a20", share: 0.45 },
    sprouts: 0.32,
    rain: 0.4,
    mist: { color: "#d9dfe0", amount: 0.35 },
    leaves: { fresh: 0, turned: 0.3, quiet: 0.5, deep: 0.5 },
    sounds: { add: ["rain"], without: ["crickets", "birds"] },
  },
};

/** A desert has no snow and no falling leaves. Its great moment is the rain. */
const DESERT: Year = {
  spring: {
    ...SUMMER,
    says: "It has rained, and the desert blooms",
    light: { color: "#fff4e6", share: 0.6, strength: 0.95, height: 1.05 },
    fill: 1.1,
    backdrop: { top: "#b7c9d6", bottom: "#f0e4d8", share: 0.6 },
    far: { color: "#a8a493", share: 0.4 },
    soil: { color: "#6b4a32", share: 0.3 },
    sprouts: 0.36,
    leaves: { fresh: 0.75, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 1 },
    sounds: { add: ["birds"], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    says: "Wind and dust in the evening light",
    light: { color: "#ff9d5c", share: 0.6, strength: 1.05, height: 0.5 },
    fill: 0.9,
    backdrop: { top: "#c99a78", bottom: "#eabf8e", share: 0.75 },
    far: { color: "#c08a63", share: 0.7 },
    mist: { color: "#e6b98a", amount: 0.6 },
    wind: 1.9,
    sounds: { add: ["wind"], without: ["crickets"] },
  },
  winter: {
    ...SUMMER,
    says: "Clear and cold, with frost in the morning",
    light: { color: "#dce6ff", share: 0.7, strength: 0.95, height: 0.5 },
    fill: 1.1,
    backdrop: { top: "#93aed0", bottom: "#ead9d6", share: 0.7 },
    far: { color: "#8f9bb4", share: 0.6 },
    frost: 0.06,
    leaves: { fresh: 0, turned: 0, quiet: 0.3, deep: 0 },
    sounds: { add: [], without: ["crickets"] },
  },
};

/** It is always green there and never cold. Half of the year is wet. */
const TROPICS: Year = {
  spring: {
    ...SUMMER,
    says: "The first showers, and new leaves",
    light: { color: "#fffbe0", share: 0.5, strength: 1.05, height: 1 },
    fill: 1.06,
    backdrop: { top: "#c4dccb", bottom: "#e4ecce", share: 0.5 },
    soil: { color: "#2f2418", share: 0.25 },
    rain: 0.12,
    leaves: { fresh: 0.85, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0.3 },
    sounds: { add: ["birds"], without: [] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    says: "The great rain. Everything drips",
    light: { color: "#d5e2d8", share: 0.75, strength: 0.62, height: 1 },
    fill: 1.05,
    backdrop: { top: "#7f9a92", bottom: "#b4c6ba", share: 0.75 },
    far: { color: "#7d958b", share: 0.6 },
    soil: { color: "#1f1711", share: 0.55 },
    rain: 0.7,
    mist: { color: "#d2dfd8", amount: 0.8 },
    leaves: { fresh: 0, turned: 0, quiet: 0, deep: 0.9 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 1, carpet: 0 },
    sounds: { add: ["rain", "drips"], without: ["birds", "crickets"] },
  },
  winter: {
    ...SUMMER,
    says: "The dry months, with warm low sun",
    light: { color: "#ffdc9e", share: 0.7, strength: 1.22, height: 0.7 },
    fill: 0.95,
    backdrop: { top: "#d9d6b4", bottom: "#f1e2b8", share: 0.6 },
    far: { color: "#b3ad7c", share: 0.5 },
    soil: { color: "#7a5a3a", share: 0.22 },
    leaves: { fresh: 0.15, turned: 0.22, quiet: 0.15, deep: 0 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0 },
    sounds: { add: ["crickets"], without: [] },
  },
};

/** The sea keeps the frost away. What changes is the light and the weather. */
const COAST: Year = {
  spring: {
    ...SUMMER,
    says: "A fresh breeze, and flowers above the tide",
    light: { color: "#f7fbff", share: 0.6, strength: 1.1, height: 0.92 },
    fill: 1.08,
    backdrop: { top: "#b3d0de", bottom: "#eaf2f0", share: 0.6 },
    far: { color: "#a9c2cc", share: 0.5 },
    wind: 1.15,
    leaves: { fresh: 0.75, turned: 0, quiet: 0, deep: 0 },
    strewn: { leaves: 0, flowers: 0, mushrooms: 0, carpet: 0.55 },
    sounds: { add: [], without: ["crickets"] },
  },
  summer: SUMMER,
  autumn: {
    ...SUMMER,
    says: "Storm, spray and rain on the glass",
    light: { color: "#cfd8da", share: 0.7, strength: 0.75, height: 0.7 },
    fill: 0.98,
    backdrop: { top: "#6f7f88", bottom: "#b3bdbd", share: 0.8 },
    far: { color: "#76868c", share: 0.7 },
    soil: { color: "#3a342c", share: 0.3 },
    rain: 0.55,
    mist: { color: "#d3dada", amount: 0.5 },
    wind: 2,
    leaves: { fresh: 0, turned: 0.8, quiet: 0, deep: 0.3 },
    sounds: { add: ["wind"], without: ["birds", "crickets"] },
  },
  winter: {
    ...SUMMER,
    says: "Low white winter light over the sea",
    light: { color: "#fff3e0", share: 0.7, strength: 1.12, height: 0.38 },
    fill: 1.1,
    backdrop: { top: "#a7bccb", bottom: "#f4ece0", share: 0.8 },
    far: { color: "#a4b4be", share: 0.7 },
    frost: 0.12,
    leaves: { fresh: 0, turned: 0.8, quiet: 1, deep: 0.3 },
    sounds: { add: ["wind"], without: ["birds", "crickets"] },
  },
};

export const YEARS: Record<Climate, Year> = {
  woodland: WOODLAND,
  meadow: MEADOW,
  heights: HEIGHTS,
  mild: MILD,
  desert: DESERT,
  tropics: TROPICS,
  coast: COAST,
};

/** What blooms there when the season strews flowers. */
export const PETALS: Record<Climate, readonly string[]> = {
  woodland: ["#ffffff", "#ffffff", "#f6e9f4", "#e7dcf6"],
  meadow: ["#ffffff", "#fff3b8", "#f2dcef", "#dfe4fb"],
  heights: ["#ffffff", "#d9d2f4", "#c3b6ec", "#fff6c4"],
  mild: ["#f0b3c4", "#ffffff", "#d8a3d6", "#f6d86b"],
  desert: ["#f7c948", "#f59f3d", "#e86aa6", "#f7e58c", "#c77fd6"],
  tropics: ["#ffffff", "#ffd9e6", "#ffe58a"],
  coast: ["#f0a9c4", "#ffffff", "#f6cfe0"],
};
