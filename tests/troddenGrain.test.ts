import { expect, it } from "vitest";
import { createTroddenGrain, troddenPictures } from "../src/render/troddenGrain";

it("draws the same path as ever, and only once for all jars", () => {
  const { look, lean } = troddenPictures();
  // Any other picture gives another number. A path that somebody walked should not change under them by accident.
  let sum = 2166136261;
  for (const picture of [look, lean]) for (const value of picture) sum = Math.imul(sum ^ value, 16777619) >>> 0;
  expect(sum).toBe(3120824571);
  expect(createTroddenGrain().look.image.data).toBe(look);
});
