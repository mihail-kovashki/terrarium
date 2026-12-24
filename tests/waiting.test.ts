import { nextItem, placeItem } from "../src/sim/items";
import { serialize } from "../src/sim/save";
import { describe, expect, it } from "vitest";
import { frameOf, LAST_LOOK, lastLookAt, NARROWEST, SHAPES, sizeOf } from "../src/app/waiting";
import { openJar, SAVE_KEY, type Store } from "../src/app/storage";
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

describe("the last look at a player's own jar", () => {
  const view = { azimuth: 0.4, polar: 1.1, distance: 7, at: { x: 0, y: 1, z: 0 } };
  const jar = { seed: 7, view };
  const look = { seed: 7, view, width: 1500, height: 1000, narrowest: 0.64, lifted: 20, picture: "data:image/webp;base64,AAAA" };

  it("is shown as large as the jar will be", () => {
    expect(frameOf(look)(1500, 1000)).toEqual({ width: 1500, height: 1000, lifted: 20, likely: 20 });
    expect(frameOf(look)(1200, 800)).toEqual({ width: 1200, height: 800, lifted: 16, likely: 20 });
    // Where the window is narrower than the jar, its size goes by the width.
    expect(frameOf({ ...look, width: 400, height: 800 })(300, 600).width).toBeCloseTo(300, 6);
  });

  it("is only shown for the same jar, seen from the same place, in a window it fills", () => {
    expect(lastLookAt(look, jar, 1500, 1000)).toBe(look);
    expect(lastLookAt(look, { ...jar, seed: 8 }, 1500, 1000)).toBeUndefined();
    expect(lastLookAt(look, { ...jar, view: { ...view, azimuth: 0.5 } }, 1500, 1000)).toBeUndefined();
    expect(lastLookAt(look, jar, 1900, 1000)).toBeUndefined();
    // Here the tools are lower, so the jar stands lower too.
    expect(lastLookAt(look, jar, 750, 500)).toBeUndefined();
    expect(lastLookAt(look, jar, 900, 600)).toBe(look);
    expect(lastLookAt(look, jar, 720, 480)).toBeUndefined();
    expect(lastLookAt(look, undefined, 1500, 1000)).toBeUndefined();
    expect(lastLookAt(undefined, jar, 1500, 1000)).toBeUndefined();
    expect(lastLookAt({ ...look, picture: "https://example.com/a.png" }, jar, 1500, 1000)).toBeUndefined();
    expect(lastLookAt({ ...look, narrowest: 0 }, jar, 1500, 1000)).toBeUndefined();
  });

  it("gives way when the browser is full and the jar has changed", () => {
    const all = new Map<string, string>();
    let room = Infinity;
    const store: Store = {
      getItem: (key) => all.get(key) ?? null,
      setItem(key, value) {
        const others = [...all].reduce((sum, [name, text]) => sum + (name === key ? 0 : text.length), 0);
        if (others + value.length > room) throw new Error("full");
        all.set(key, value);
      },
    };
    const { state, save } = openJar(() => store, 0, 7);
    expect(save(state)).toBe(true);
    all.set(LAST_LOOK, "x".repeat(20_000));
    // Not a letter more.
    room = [...all.values()].join("").length;
    placeItem(state, nextItem(state, "fern", { x: 0.2, z: 0.1, scale: 1 }));
    expect(save(state)).toBe(true);
    expect(all.get(SAVE_KEY)).toBe(serialize(state));
    expect(all.get(LAST_LOOK)).toBe("");
  });

});
