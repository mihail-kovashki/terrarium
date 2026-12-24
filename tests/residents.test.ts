import { describe, expect, it } from "vitest";
import { ItemsView } from "../src/render/items";
import { newJar } from "../src/landscape";
import footprints from "../src/sim/footprints.json";
import { nextItem, placeItem } from "../src/sim/items";
import { foundAt, posesOf } from "../src/sim/residents";

describe("small figures", () => {
  it("are found at something by the hour, and only as themselves", () => {
    expect([3, 5.99, 6, 12, 17.99, 18, 23].map((hour) => foundAt("ornament-hedgehog-asleep", hour)?.split("-").at(-1))).toEqual(["lantern", "lantern", "asleep", "asleep", "asleep", "lantern", "lantern"]);
    expect([6.99, 7, 16.99, 17].map((hour) => foundAt("ornament-mouse-scarf", hour)?.split("-").at(-1))).toEqual(["reading", "scarf", "scarf", "reading"]);
    expect([8, 12, 17, 23, 2].map((hour) => foundAt("ornament-frog-fishing", hour)?.split("-").at(-1))).toEqual(["fishing", "umbrella", "fishing", "umbrella", "umbrella"]);
    expect(foundAt(null, 3)).toBeUndefined();
  });

  it("rest at noon and at night when they are a tortoise", () => {
    expect([6, 9, 13, 16, 20].map((hour) => foundAt("ornament-tortoise-resting", hour)?.split("-").at(-1))).toEqual(["resting", "looking", "resting", "looking", "resting"]);
  });

  it("keep to the pose that suits the spot chosen for them", () => {
    expect(posesOf("ornament-mouse-sipping")).toEqual([]);
    expect(posesOf("ornament-frog-umbrella")).toEqual([]);
  });

  it("have a model for everything they do", () => {
    const models = ["ornament-hedgehog-asleep", "ornament-mouse-scarf", "ornament-frog-fishing", "ornament-tortoise-looking"].flatMap(posesOf);
    expect(models).toHaveLength(8);
    for (const model of models) expect(footprints).toHaveProperty(model);
  });

  it("are only shown another way, and the jar keeps them as they were put", () => {
    const state = newJar("forest", 3, 0);
    placeItem(state, { ...nextItem(state, "ornament", { x: 0.2, z: 0.1 }), model: "ornament-hedgehog-lantern" });
    const before = JSON.stringify(state);
    const view = new ItemsView(state);
    const { id } = state.items[0]!;
    view.pose(state, new Map([[id, "ornament-hedgehog-asleep"]]));
    expect(view.drawn).toMatchObject([{ id, model: "ornament-hedgehog-asleep", x: state.items[0]!.x }]);
    expect(JSON.stringify(state)).toBe(before);
    view.pose(state, new Map());
    expect(view.drawn).toEqual(state.items);
  });
});
