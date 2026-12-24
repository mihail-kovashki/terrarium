import { describe, expect, it } from "vitest";
import { ItemsView } from "../src/render/items";
import { newJar } from "../src/landscape";
import footprints from "../src/sim/footprints.json";
import { DAY_MS } from "../src/sim/growth";
import { isPlant, nextItem, placeItem } from "../src/sim/items";
import { foundAt, posesOf } from "../src/sim/residents";
import { Room } from "../src/sim/whereabouts";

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
    view.pose(state, new Map([[id, { model: "ornament-hedgehog-asleep" }]]));
    expect(view.drawn).toMatchObject([{ id, model: "ornament-hedgehog-asleep", x: state.items[0]!.x }]);
    expect(JSON.stringify(state)).toBe(before);
    view.pose(state, new Map());
    expect(view.drawn).toEqual(state.items);
  });
});

describe("where they are found", () => {
  const jar = (...things: [kind: string, x: number, z: number, model?: string][]) => {
    const state = newJar("forest", 3, 0);
    for (const [kind, x, z, model] of things) placeItem(state, { ...nextItem(state, kind, { x, z, turn: 0, scale: 1 }, model ? [model] : []), ...(isPlant(kind) && { age: 20 * DAY_MS }) });
    return state;
  };
  const roomIn = (state: ReturnType<typeof jar>, water?: number) => {
    const [figure, ...others] = state.items;
    return { figure: figure!, others, room: new Room(state.soil, others, water) };
  };
  const HEDGEHOG = "ornament-hedgehog-lantern";

  it("goes to a door sooner than to a signpost, and to nothing else", () => {
    const { figure, room } = roomIn(jar(["ornament", 0, 0.6, HEDGEHOG], ["ornament", 0.5, 0, "ornament-signpost-arrows"], ["ornament", -0.5, 0, "ornament-door-round"], ["fern", 0, -0.5]));
    expect(room.drawnTo(figure, "door").map(({ model }) => model)).toEqual(["ornament-door-round", "ornament-signpost-arrows"]);
  });

  it("stands before the door, and at the same place every time", () => {
    const { figure, others, room } = roomIn(jar(["ornament", 0.6, 0.4, HEDGEHOG], ["ornament", -0.3, -0.3, "ornament-door-round"]));
    const spot = room.beside(figure, others[0]!, 0, false)!;
    expect(spot.z).toBeGreaterThan(others[0]!.z);
    expect(room.beside(figure, others[0]!, 0, false)).toEqual(spot);
    expect(room.isStillFree(figure, spot)).toBe(true);
  });

  it("never stands in a plant, on a stone or in water", () => {
    const { figure, room } = roomIn(jar(["ornament", 0.8, 0, HEDGEHOG], ["fern", 0, 0], ["rock", -0.6, 0, "rock-river-round"]));
    expect(room.isFree(0, 0, 0.15, 0.3)).toBe(false);
    expect(room.isFree(-0.6, 0, 0.15, 0.3)).toBe(false);
    expect(room.isFree(0.8, 0, 0.15, 0.3)).toBe(true);
    const flooded = roomIn(jar(["ornament", 0.8, 0, HEDGEHOG], ["ornament", 0, 0, "ornament-door-round"]), 2);
    expect(flooded.room.beside(flooded.figure, flooded.others[0]!, 0, false)).toBeUndefined();
    expect(figure.x).toBe(0.8);
  });

  it("stays at home where a jar is full", () => {
    const things = Array.from({ length: 40 }, (_, i): [string, number, number] => ["fern", Math.sin(i * 2.4) * Math.sqrt(i / 40), Math.cos(i * 2.4) * Math.sqrt(i / 40)]);
    const { figure, others, room } = roomIn(jar(["ornament", 0, 0, HEDGEHOG], ["ornament", 0.3, 0, "ornament-door-round"], ...things));
    expect(room.beside(figure, others[0]!, 0, false)).toBeUndefined();
  });
});
