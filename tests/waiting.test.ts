import { describe, expect, it } from "vitest";
import { NARROWEST, SHAPES, sizeOf } from "../src/app/waiting";
import { JAR } from "../src/sim/jar";

describe("the picture that stands where the jar will be", () => {
  // As `fit` in src/render/camera.ts works it out, whose lens sees 32 degrees from top to bottom.
  const narrowest = (2 * JAR.half.x + 0.5) / (2 * JAR.view.distance * Math.tan((16 * Math.PI) / 180));

  it("knows from where on the camera steps back", () => {
    expect(NARROWEST).toBeCloseTo(narrowest, 3);
  });

  it.each([[1512, 982], [2560, 1080], [1000, 1000], [768, 1024], [820, 1180], [390, 844], [360, 800]])("shows the jar as large as the camera does in a window of %i × %i", (width, height) => {
    const aspect = width / height;
    /** Pixels of the page for each unit at the jar, as parts of what the window is high. */
    const real = height / Math.max(narrowest / aspect, 1);
    const picture = sizeOf(width, height);
    const shape = picture.width / picture.height;
    expect(picture.height / Math.max(narrowest / shape, 1)).toBeCloseTo(real, 0);
    expect(Object.values(SHAPES).some((one) => Math.abs(one - shape) < 1e-6)).toBe(true);
    // Only very wide windows show more than there is in the picture.
    expect(picture.width).toBeGreaterThanOrEqual(width - 1);
    expect(picture.height).toBeGreaterThanOrEqual(height - 1);
  });
});
