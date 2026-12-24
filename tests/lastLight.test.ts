import { expect, it } from "vitest";
import { hourAt, sinceLight } from "../src/app/passing";
import { DAY_MS } from "../src/sim/growth";

const HOUR = DAY_MS / 24;

it("shows what is told in the last light of the day, whenever somebody comes after dark", () => {
  for (const hour of [19, 20.5, 23, 0.5, 3, 6.5]) {
    const start = 17;
    const gone = (((hour - start + 24) % 24) + 24) * HOUR;
    const dark = sinceLight(hour, gone);
    expect(dark, `${hour}`).toBeGreaterThan(0);
    expect(hourAt(start, gone - dark * HOUR, 1)).toBeCloseTo(18.6);
  }
});

it("leaves the day as it is, and a short evening away", () => {
  for (const hour of [7, 9, 13, 18.5]) expect(sinceLight(hour, 3 * DAY_MS), `${hour}`).toBe(0);
  // It was dark already when they left, so there is no light to go back to.
  expect(sinceLight(23.9, 4 * HOUR)).toBe(0);
});
