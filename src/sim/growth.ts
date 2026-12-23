export const DAY_MS = 24 * 60 * 60 * 1000;
export const MATURE_MS = 14 * DAY_MS;

/**
 * How grown a plant is, from 0 when planted to 1 when mature. Growth is
 * quickest at the start, so that the first day away already shows.
 */
export function growthAt(ageMs: number): number {
  const t = Math.min(Math.max(ageMs / MATURE_MS, 0), 1);
  return 1 - (1 - t) ** 2;
}
