import { DAY_MS } from "../sim/growth";

/** How long the days take to pass, in seconds. A night then takes two or more, slow enough not to flicker for anybody. */
const PASS_S = { least: 4.2, day: 2.6 } as const;
/** Of longer absences whole days are left out. */
const MOST_NIGHTS = 3;
const HOUR_MS = DAY_MS / 24;

/** How much of the time away is shown. Whole days are left out, so that it ends at the hour it is. */
export const shownOf = (gone: number): number => gone - Math.max(Math.floor(gone / DAY_MS) - MOST_NIGHTS, 0) * DAY_MS;

/** Until this hour there is light enough to see something small. */
const LAST_LIGHT = 18.6;
/** From here on it is morning. */
const FIRST_LIGHT = 7;

/** How many hours ago the last light was, when it is dark at this hour. Nothing when it was dark already as the player left. */
export function sinceLight(hour: number, gone: number): number {
  const since = (hour - LAST_LIGHT + 24) % 24;
  return since < FIRST_LIGHT - LAST_LIGHT + 24 && since * HOUR_MS < gone ? since : 0;
}

/** How many seconds that takes. */
export const passesFor = (gone: number): number => Math.max(PASS_S.least, (PASS_S.day * shownOf(gone)) / DAY_MS);

/** Hours in which the light changes, and how long they take beside others. Morning comes more quickly than evening, so it is held back more. */
const SLOW = [
  { from: 4.3, to: 7.6, takes: 5 },
  { from: 17.5, to: 21.4, takes: 2.7 },
] as const;
const STEP = 0.1;
const takes = (hour: number): number => SLOW.find(({ from, to }) => hour >= from && hour < to)?.takes ?? 1;

/** The hour of the jar's day at this part of the way, from 0 to 1. Noon and midnight pass quickly, so that light and dark turn into each other gently. */
export function hourAt(start: number, gone: number, part: number): number {
  const steps = Math.ceil(shownOf(gone) / HOUR_MS / STEP);
  const at = (i: number) => takes((start + i * STEP) % 24);
  let whole = 0;
  for (let i = 0; i < steps; i++) whole += at(i);
  let left = part * whole;
  let i = 0;
  while (i < steps && left > at(i)) left -= at(i++);
  const hours = i < steps ? (i + left / at(i)) * STEP : steps * STEP;
  return (start + Math.min(hours, shownOf(gone) / HOUR_MS)) % 24;
}
