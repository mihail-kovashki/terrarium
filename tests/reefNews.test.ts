import { describe, expect, it } from "vitest";
import { isStale, REMEMBERS } from "../src/app/findWords";
import { hiddenFrom, type Extent } from "../src/app/sight";
import type { Item } from "../src/sim/items";

const fan: Extent = { item: { id: 1, kind: "coral", x: 0, z: 0 } as Item, foot: 0, tall: 0.8, wide: 1 };
/** Looks from this side, nearly level. */
const from = (azimuth: number) => ({ polar: 1.2, azimuth, distance: 2 });

describe("what can be seen beside a wide plant", () => {
  it("is what stands at its edge, from that side and not from behind", () => {
    const clam = { x: 0, y: 0.08, z: 0.24 };
    expect(hiddenFrom(clam, 0.12, [fan], from(0))).toBe(0);
    expect(hiddenFrom(clam, 0.12, [fan], from(Math.PI))).toBeCloseTo(1);
  });

  it("is not what stands behind it", () => {
    expect(hiddenFrom({ x: 0, y: 0.08, z: -0.6 }, 0.12, [fan], from(0))).toBeCloseTo(1);
  });
});

describe("news that was told already", () => {
  it("is told again after two visits when it is a clam, and after four otherwise", () => {
    const visits = ["", "", "clam coral", "shoot coral"];
    expect(isStale("clam coral", visits)).toBe(false);
    expect(isStale("clam coral", ["", "clam coral"])).toBe(true);
    expect(isStale("shoot coral", visits)).toBe(true);
    expect(isStale("shoot coral", [...Array<string>(REMEMBERS).fill(""), "shoot coral"])).toBe(false);
  });
});
