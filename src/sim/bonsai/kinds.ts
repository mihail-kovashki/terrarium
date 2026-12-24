import type { Vec3 } from "../shapes/shape";
import { linear } from "../shapes/shape";

/** The first is what every tree was before there was a choice, so it is what a save without a word about it means. */
export const TREE_KINDS = ["elm", "maple", "pine", "cherry"] as const;
export type TreeKind = (typeof TREE_KINDS)[number];

/** What makes one kind of tree different from another. */
export interface Habit {
  /** How many times as old as an elm a new one is. It takes longer until there is something to see. */
  older: number;
  /** Buds come in pairs, one on each side, and not by turns. */
  pairs: boolean;
  /** How steeply branches and twigs go up in the end, in radians. */
  rises: { branch: number; twig: number };
  /** How thick its twigs and the finest ones are, compared to an elm's. */
  twigs: readonly [number, number];
  /** How much the lengths of its shoots differ, compared to an elm's. */
  uneven: number;
  /** How far up a shoot goes that a cut has woken. */
  wakes: number;
  /** No twig is drawn thinner than this. */
  finest: number;
  /** The year shows on it, and it answers a cut by the season. */
  seasons: boolean;
  /** Its leaves open, turn and fall with the year, so in winter its wood is all there is to see. */
  sheds: boolean;
  /** Bare wood sleeps and can wake. Where it can't, a cut that leaves nothing green leaves dead wood, for good. */
  wakens: boolean;
  /** Twigs that came to rest set flower buds for the spring. */
  flowers?: boolean;
  /** How much more air there is between the branches on its trunk than on an elm. */
  airy: number;
  /** How much of a branch is bare before its first twig, or as on an elm. */
  bare?: number;
  /** How much it thins out in its own shade, compared to an elm. */
  thins: number;
  /** How long a leaf is, the space between two of them, and what is left of that space on a tree that was cut again and again. */
  leaf: { shape: "leaf" | "lobed" | "needles"; long: number; apart: number; closer: number };
  bark: { dark: Vec3; pale: Vec3; twig: Vec3; /** How much of the rough bark of old wood it gets, from 0 to 1. */ rough: number; /** For how many days it goes on getting rougher. */ ages: number };
}

export const HABITS: Record<TreeKind, Habit> = {
  elm: {
    older: 1,
    pairs: false,
    rises: { branch: 0.12, twig: 0.06 },
    twigs: [1, 1],
    uneven: 1,
    wakes: 0.45,
    finest: 0,
    seasons: false,
    sheds: false,
    wakens: true,
    airy: 1,
    thins: 1,
    leaf: { shape: "leaf", long: 0.042, apart: 0.0072, closer: 0.5 },
    bark: { dark: linear("#85756a"), pale: linear("#a3958a"), twig: linear("#74643f"), rough: 1, ages: 0 },
  },
  // Smooth grey wood, red young twigs, and branches that open like a hand.
  maple: {
    older: 2,
    pairs: true,
    rises: { branch: 0.3, twig: 0.15 },
    twigs: [0.8, 1.05],
    uneven: 1.9,
    wakes: 0.2,
    finest: 0.0015,
    seasons: true,
    sheds: true,
    wakens: true,
    airy: 1,
    thins: 1,
    leaf: { shape: "lobed", long: 0.068, apart: 0.025, closer: 0.85 },
    bark: { dark: linear("#837b70"), pale: linear("#aaa294"), twig: linear("#7b4c3d"), rough: 0.4, ages: 0 },
  },
  // Bare branches that hang a little, each with a pad of needles at its end, and bark that breaks into plates.
  pine: {
    older: 2.6,
    pairs: false,
    rises: { branch: -0.12, twig: 0.1 },
    twigs: [1.25, 1.3],
    uneven: 1.2,
    wakes: 0.4,
    finest: 0.0022,
    seasons: true,
    sheds: false,
    wakens: false,
    airy: 1.6,
    bare: 0.42,
    thins: 0.3,
    leaf: { shape: "needles", long: 0.052, apart: 0.0066, closer: 1.9 },
    bark: { dark: linear("#6b5548"), pale: linear("#97806f"), twig: linear("#86694a"), rough: 1, ages: 160 },
  },
  // Dark smooth wood with pale bands around it, and in spring flowers before the leaves.
  cherry: {
    older: 2,
    pairs: false,
    rises: { branch: 0.34, twig: 0.24 },
    twigs: [0.95, 1.1],
    uneven: 1.4,
    wakes: 0.4,
    finest: 0.0016,
    seasons: true,
    sheds: true,
    wakens: true,
    flowers: true,
    airy: 1.15,
    thins: 1,
    leaf: { shape: "leaf", long: 0.064, apart: 0.02, closer: 1 },
    bark: { dark: linear("#54403c"), pale: linear("#7a625a"), twig: linear("#5e3d37"), rough: 0.3, ages: 0 },
  },
};
