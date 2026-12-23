import { createRandom } from "./random";
import { fromCore, type Vessel } from "./vessel";

/** One of many small things strewn on the ground. Its size, turn and shade follow from its seed. */
export interface Piece {
  /** The name of what it is. What that looks like is not the simulation's business. */
  what: string;
  x: number;
  z: number;
  seed: number;
}

/** More than this would slow the drawing down. */
export const MOST_PIECES = 1500;
/** Places are kept to this part of a unit, so that saves stay short. */
export const PLACE_PRECISION = 1e3;
const round = (value: number) => (Math.round(value * PLACE_PRECISION) + 0) / PLACE_PRECISION;

interface Spot {
  x: number;
  z: number;
  reach: number;
}

/** Strews some more pieces around a spot, one for each seed. They stay off the glass. */
export function strew(vessel: Vessel, pieces: readonly Piece[], what: string, { x, z, reach }: Spot, seeds: readonly number[]): readonly Piece[] {
  const added: Piece[] = [];
  for (const seed of seeds) {
    if (pieces.length + added.length >= MOST_PIECES) break;
    const random = createRandom(seed);
    const angle = random() * Math.PI * 2;
    // A little denser in the middle than an even spread would be.
    const away = random() ** 0.65 * reach;
    const [px, pz] = [round(x + Math.cos(angle) * away), round(z + Math.sin(angle) * away)];
    if (fromCore(vessel, px, pz) < vessel.innerRadius - 0.03) added.push({ what, x: px, z: pz, seed });
  }
  return added.length > 0 ? [...pieces, ...added] : pieces;
}

/** Sweeps away everything within reach. */
export function sweep(pieces: readonly Piece[], { x, z, reach }: Spot): readonly Piece[] {
  const left = pieces.filter((piece) => Math.hypot(piece.x - x, piece.z - z) > reach);
  return left.length < pieces.length ? left : pieces;
}
