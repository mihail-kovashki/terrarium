import { describe, expect, it } from "vitest";
import { allModels, FAMILIES, shapesLike } from "../src/app/models";

describe("the shapes to choose from", () => {
  it("knows every model's own family, each shape with a name of its own", () => {
    for (const model of allModels()) {
      const shapes = shapesLike(model);
      expect(shapes.map((shape) => shape.model)).toContain(model);
      expect(new Set(shapes.map(({ label }) => label)).size).toBe(shapes.length);
    }
  });

  it("counts shapes that are only letters", () => {
    const family = FAMILIES.find(({ shapes }) => shapes[0] === "a")!;
    const labels = shapesLike(`${family.kind}-${family.look}-a`).map(({ label }) => label);
    expect(labels).toEqual(family.shapes.map((_, i) => String(i + 1)));
  });

  it("has none for what is made in code, or is not known here", () => {
    expect(shapesLike(null)).toEqual([]);
    expect(shapesLike("rock-from-tomorrow")).toEqual([]);
  });
});
