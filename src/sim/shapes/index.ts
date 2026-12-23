import { growthAt } from "../growth";
import type { ItemKind } from "../items";
import { fern } from "./fern";
import { moss } from "./moss";
import { rock } from "./rock";
import type { Shape } from "./shape";
import { vine } from "./vine";
import { wood } from "./wood";

const makers: Record<ItemKind, (seed: number, growth: number) => Shape> = {
  moss,
  fern,
  vine,
  rock,
  wood,
};

/** Draws every item of a kind as one ready-made model instead of making it in code. */
export function useModel(kind: ItemKind, shape: Shape): void {
  makers[kind] = () => shape;
}

/** The same kind, seed and age always give the same shape. */
export function itemShape(kind: ItemKind, seed: number, ageMs: number): Shape {
  return makers[kind](seed, growthAt(ageMs));
}
