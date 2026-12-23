import { describe, expect, it } from "vitest";
import { layOut, placeAmong, type Thing } from "../src/sim/ground";
import { arrangedChange, arrangementOf, History } from "../src/sim/history";
import { fitPlacement, nextItem, placeItem, tiltedUp, tiltOf, type Placement } from "../src/sim/items";
import { JAR } from "../src/sim/jar";
import { FLOOR, innerRadiusAt } from "../src/sim/vessel";
import { deserialize, serialize } from "../src/sim/save";
import { itemShape } from "../src/sim/shapes";
import { fitPlant } from "../src/sim/shapes/fit";
import { createSoil } from "../src/sim/soil";
import { createJar } from "../src/sim/state";

const state = createJar(3, 0);
const soil = createSoil(3);
const thing = (kind: string, id: number, place: Partial<Placement>): Thing => {
  const item = { ...nextItem(state, kind, { x: 0, z: 0, turn: 0.4, scale: 1, ...place }), id };
  return { item, shape: itemShape(kind, item.seed, 0) };
};
const poseOf = (...things: Thing[]) => layOut(soil, things).poses.get(things.at(-1)!.item.id)!;

describe("tilting", () => {
  it("turns angles into a way up and back", () => {
    for (const tilt of [[0.3, -0.8], [0, 0], [-2, 1.5]] as const) {
      const [right, front] = tiltOf(tiltedUp(tilt));
      expect(right).toBeCloseTo(tilt[0]);
      expect(front).toBeCloseTo(tilt[1]);
    }
  });

  it("stands a piece of wood on its end, touching the soil", () => {
    const flat = poseOf(thing("wood", 1, {}));
    const upright = poseOf(thing("wood", 1, { tilt: [Math.PI / 2, 0] }));
    expect(upright.up[1]).toBeCloseTo(0);
    expect(upright.y).toBeGreaterThan(flat.y + 0.3);
  });

  it("keeps something tipped over inside the glass", () => {
    const layout = layOut(soil, [thing("wood", 1, {})]);
    for (let i = 0; i < 12; i++) {
      const wanted = { x: Math.cos(i) * 1.1, z: Math.sin(i) * 1.1, turn: i, scale: 1.2, tilt: [i / 4, 1 - i / 6] as const, lift: 0 };
      const found = placeAmong(layout, [thing("wood", 1, {})], 1, wanted);
      expect(found).toBeDefined();
      expect(found!.layout.outside.size).toBe(0);
    }
  });

  it("leans a plant without moving its foot or passing the glass", () => {
    const { item } = thing("fern", 1, { x: 0.8, tilt: [1, 0], turn: 0 });
    const shape = itemShape("fern", item.seed, 1e10);
    const { positions } = fitPlant(shape, item, { soil });
    const upright = fitPlant(shape, { ...item, tilt: null }, { soil });
    let [middle, before] = [0, 0];
    for (let i = 0; i < positions.length; i += 3) {
      const y = Math.min(Math.max(positions[i + 1]! + 0.5, FLOOR), JAR.rim);
      expect(Math.hypot(item.x + positions[i]!, item.z + positions[i + 2]!)).toBeLessThan(innerRadiusAt(JAR, Math.max(y, 0.5)) + 1e-6);
      middle += positions[i]!;
      before += upright.positions[i]!;
    }
    expect(middle).toBeGreaterThan(before);
  });
});

describe("burying and lifting", () => {
  it("moves something by as much as was asked, but never out through the bottom", () => {
    const rest = poseOf(thing("rock", 1, {})).y;
    expect(poseOf(thing("rock", 1, { lift: 0.5 })).y).toBeCloseTo(rest + 0.5);
    expect(poseOf(thing("rock", 1, { lift: -0.1 })).y).toBeCloseTo(rest - 0.1);
    expect(poseOf(thing("rock", 1, { lift: -0.45 })).y).toBeGreaterThan(FLOOR);
  });

  it("lets nothing rest on what floats well above the ground", () => {
    const below = thing("rock", 1, { lift: 0.9 });
    expect(poseOf(below, thing("rock", 2, {})).y).toBeCloseTo(poseOf(thing("rock", 2, {})).y);
    expect(poseOf({ ...below, item: { ...below.item, lift: 0 } }, thing("rock", 2, {})).y).toBeGreaterThan(0.7);
  });
});

it("saves tilt, height and group, and gives older jars none", () => {
  const jar = createJar(9, 0);
  placeItem(jar, { ...nextItem(jar, "rock", { tilt: [0.1 + 0.2, -1], lift: -0.123 }), group: 4 });
  expect(deserialize(serialize(jar), 0)).toEqual({ ok: true, state: jar });

  const [{ tilt, lift, group, ...item }] = jar.items as [(typeof jar.items)[number]];
  expect([tilt, lift, group]).toEqual([[0.1 + 0.2, -1], -0.123, 4]);
  const old = JSON.stringify({ ...JSON.parse(serialize(jar)), version: 9, items: [item] });
  expect(deserialize(old, 0)).toEqual({ ok: true, state: { ...jar, items: [{ ...item, tilt: null, lift: 0, group: null }] } });
});

it("takes back a change to several things as one step, and keeps their growth", () => {
  const jar = createJar(10, 0);
  for (const kind of ["fern", "rock"]) placeItem(jar, nextItem(jar, kind));
  const before = arrangementOf(jar.items);
  expect(arrangedChange(before, arrangementOf(jar.items))).toBeUndefined();
  for (const item of jar.items) Object.assign(item, fitPlacement(JAR, item.kind, { ...item, x: 0.4, lift: 0.2 }), { group: 1 });
  const history = new History();
  history.record(arrangedChange(before, arrangementOf(jar.items))!);
  jar.items[0]!.age = 500;
  history.undo(jar);
  expect(arrangementOf(jar.items)).toEqual(before);
  expect(jar.items[0]!.age).toBe(500);
  history.redo(jar);
  expect(jar.items.map(({ x, group }) => [x, group])).toEqual([[0.4, 1], [0.4, 1]]);
});

it("saves how mossy a rock is, and gives older jars bare ones", () => {
  const jar = createJar(9, 0);
  placeItem(jar, { ...nextItem(jar, "rock"), moss: 0.45 });
  const text = serialize(jar);
  expect(deserialize(text, 0)).toEqual({ ok: true, state: jar });
  const old = JSON.parse(text);
  delete old.items[0].moss;
  expect(deserialize(JSON.stringify({ ...old, version: 15 }), 0)).toEqual({ ok: true, state: { ...jar, items: [{ ...jar.items[0], moss: 0 }] } });
});
