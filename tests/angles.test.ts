import { describe, expect, it } from "vitest";
import { angles } from "../src/app/angles";
import type { Extent } from "../src/app/sight";
import { JAR } from "../src/sim/jar";
import type { Item } from "../src/sim/items";
import type { View } from "../src/sim/state";

const view: View = { azimuth: 0.4, polar: 1.2, distance: 6, at: { x: 0, y: 1, z: 0 } };
const one = (id: number, kind: string, { x = 0, z = 0, tall = 0.5, wide = 0.4, model = null as string | null, turn = 0 } = {}): Extent => ({
  item: { id, kind, x, z, model, turn } as Item,
  foot: 0.8,
  tall,
  wide,
});
const of = (extents: Extent[], lit = true) =>
  angles({ now: { view, hour: 12, soft: 0.35 }, extents, vessel: JAR, reach: 0.4, ratio: 1.5, lit, framed: (view) => view });

describe("pictures to begin with", () => {
  it("begin with what the player sees", () => {
    expect(of([])[0]).toMatchObject({ view, hour: 12 });
  });

  it("are of the whole jar when nothing stands in it", () => {
    expect(of([]).map(({ name }) => name)).toEqual(["As you see it", "In the last light", "At night", "From above"]);
  });

  it("have no night where the light never changes", () => {
    expect(of([], false).map(({ name }) => name)).toEqual(["As you see it", "From the side", "From above"]);
  });

  it("show a figure from its front", () => {
    const close = of([one(1, "ornament", { model: "ornament-mouse-cup", turn: 2 })]).find(({ name }) => name === "Close up")!;
    expect(close.view.azimuth).toBeCloseTo(2);
  });

  it("go round what stands in front", () => {
    const flower = one(1, "poppy", { z: -0.5, tall: 0.4, wide: 0.3 });
    const [x, z] = [Math.sin(view.azimuth) * 0.7, -0.5 + Math.cos(view.azimuth) * 0.7];
    const wood = one(2, "wood", { x, z, tall: 2, wide: 1 });
    const close = of([flower, wood]).find(({ name }) => name === "Close up")!;
    expect(Math.abs(close.view.azimuth - view.azimuth)).toBeGreaterThan(0.3);
  });

  it("don't show two of the same plant", () => {
    const names = of([one(1, "poppy", { x: -0.6 }), one(2, "poppy", { x: 0.6 })]).map(({ name }) => name);
    expect(names).toContain("Close up");
    expect(names).not.toContain("Another close up");
  });

  it("leave out moss, which everything stands on", () => {
    expect(of([one(1, "moss")]).map(({ name }) => name)).not.toContain("Close up");
  });
});
