import { describe, expect, it } from "vitest";
import { mayShow } from "../src/app/doors";

const HOUR = 60 * 60_000;
const NOW = 1_000 * HOUR;

describe("what shows itself once", () => {
  it("may show itself while the player hasn't found it", () => {
    expect(mayShow({ known: [] }, "shelf", NOW)).toBe(true);
    expect(mayShow({ known: ["something else"] }, "shelf", NOW)).toBe(true);
  });

  it("never does once the player knows it", () => {
    expect(mayShow({ known: ["shelf"] }, "shelf", NOW)).toBe(false);
  });

  it("waits for another visit when something else has shown itself on this one", () => {
    expect(mayShow({ known: [], at: NOW - HOUR / 2 }, "shelf", NOW)).toBe(false);
    expect(mayShow({ known: [], at: NOW - 2 * HOUR }, "shelf", NOW)).toBe(true);
  });

  it("doesn't wait for years after a clock was set back", () => {
    expect(mayShow({ known: [], at: NOW + 1_000 * HOUR }, "shelf", NOW)).toBe(true);
  });
});
