import type { Vec3 } from "../shapes/shape";
import { linear } from "../shapes/shape";

/** The first is what every tree was before there was a choice, so it is what a save without a word about it means. */
export const TREE_KINDS = ["elm", "maple"] as const;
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
  /** Its leaves open, turn and fall with the year, so in winter its wood is all there is to see. */
  sheds: boolean;
  /** How long a leaf is, the space between two of them, and what is left of that space on a tree that was cut again and again. */
  leaf: { long: number; apart: number; closer: number };
  bark: { dark: Vec3; pale: Vec3; twig: Vec3; /** How much of the rough bark of old wood it gets, from 0 to 1. */ rough: number };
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
    sheds: false,
    leaf: { long: 0.042, apart: 0.0072, closer: 0.5 },
    bark: { dark: linear("#85756a"), pale: linear("#a3958a"), twig: linear("#74643f"), rough: 1 },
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
    sheds: true,
    leaf: { long: 0.068, apart: 0.025, closer: 0.85 },
    bark: { dark: linear("#837b70"), pale: linear("#aaa294"), twig: linear("#7b4c3d"), rough: 0.4 },
  },
};
