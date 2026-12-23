import type { Landscape } from "../landscape";

/** How long there is between two pictures of a jar where only the wind, specks, water or rain moves, in milliseconds. */
const [QUICK, EASY, SLOW] = [32, 48, 62];

/**
 * A calmer place needs fewer pictures, because nothing in it moves by more than
 * about a point on the screen from one to the next. A leaf in a wind of
 * strength 1 moves by up to 19 points a second. The times are a little shorter
 * than two, three and four frames, because frames never come exactly on time.
 */
export function drawEvery({ brook, rain, specks, wind }: Pick<Landscape, "brook" | "rain" | "specks" | "wind">): number {
  const gusts = (wind?.strength ?? 0.5) * (wind?.pace ?? 1);
  if (brook || rain || specks?.moves || gusts > 1.1) return QUICK;
  return specks || gusts > 0.6 ? EASY : SLOW;
}
