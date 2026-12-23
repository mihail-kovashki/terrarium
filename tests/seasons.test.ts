import { Color, InstancedMesh, Matrix4, Vector3, type Group } from "three";
import { expect, it } from "vitest";
import { shortest } from "../src/app/seasonControl";
import { landscapeOf, LANDSCAPES } from "../src/landscape";
import { atHour } from "../src/render/daylight";
import { createSeasonal } from "../src/render/seasonal";
import { atSeason, hasSeasons, type InSeason } from "../src/render/seasons";
import { JAR } from "../src/sim/jar";
import { createSoil } from "../src/sim/soil";

const all = [...LANDSCAPES.values()];
const turning = all.filter(hasSeasons);
const ground = { soil: createSoil(3) };
/** Where everything lies that shows. */
const places = (group: Group): Vector3[] =>
  group.children.flatMap((mesh) => {
    if (!(mesh instanceof InstancedMesh) || !mesh.visible) return [];
    const at = new Matrix4();
    return Array.from({ length: mesh.count }, (_, i) => mesh.getMatrixAt(i, at) ?? at.clone())
      .filter((matrix) => matrix.determinant() > 0)
      .map((matrix) => new Vector3().setFromMatrixPosition(matrix));
  });
const YEAR = Array.from({ length: 17 }, (_, i) => i / 4);

it("shows a landscape as it was made in summer, and never changes it", () => {
  expect(turning).toContain(LANDSCAPES.get("forest"));
  for (const look of turning) {
    const before = structuredClone(look);
    for (const year of YEAR) atSeason(look, year);
    expect(look).toEqual(before);
    expect(atSeason(look, 1)).toBe(look);
    expect(atSeason(look, 5)).toBe(look);
  }
});

it("leaves alone a landscape where the year does not pass", () => {
  for (const look of all.filter((look) => !hasSeasons(look))) for (const year of YEAR) expect(atSeason(look, year)).toBe(look);
});

it("goes round the year without a jump", () => {
  const look = LANDSCAPES.get("forest")!;
  expect(atSeason(look, 4)).toEqual(atSeason(look, 0));
  for (const year of YEAR) {
    const [a, b] = [atSeason(look, year), atSeason(look, year + 0.001)];
    expect(Math.abs(a.light.strength - b.light.strength)).toBeLessThan(0.01);
    expect(Math.abs(a.fill - b.fill)).toBeLessThan(0.01);
    const [c, d] = [new Color(a.light.color), new Color(b.light.color)];
    expect(Math.abs(c.r - d.r) + Math.abs(c.g - d.g) + Math.abs(c.b - d.b)).toBeLessThan(0.02);
  }
});

it("has room on the ground for what the season lays there", () => {
  for (const look of turning) for (const year of YEAR) expect(atSeason(look, year).ground.patches?.length ?? 0).toBeLessThanOrEqual(3);
});

it("keeps the ground's own patches all year, so that none comes or goes at once", () => {
  for (const look of turning)
    for (const year of YEAR) expect(atSeason(look, year).ground.patches ?? []).toEqual(expect.arrayContaining([...(look.ground.patches ?? [])]));
});

it("keeps its season at every hour, and has no fireflies in the snow", () => {
  const winter = atSeason(LANDSCAPES.get("forest")!, 3) as InSeason;
  const night = atHour(winter, 23);
  expect(night.fireflies).toBe(0);
  expect((night.look as InSeason).leaves).toEqual(winter.leaves);
  expect(night.look.dusting).toEqual(winter.dusting);
});

it("lays the same leaves for the same jar, inside the glass, and takes them away again", () => {
  const autumn = (atSeason(LANDSCAPES.get("forest")!, 2) as InSeason).strewn;
  const [one, two] = [createSeasonal(JAR, 5), createSeasonal(JAR, 5)];
  for (const seasonal of [one, two]) seasonal.show(autumn, ground);
  const lying = places(one.group);
  expect(lying.length).toBeGreaterThan(100);
  expect(lying).toEqual(places(two.group));
  for (const { x, z } of lying) expect(Math.hypot(x, z)).toBeLessThan(JAR.innerRadius);
  one.show(undefined, ground);
  one.step(3, undefined, ground);
  expect(places(one.group)).toEqual([]);
  expect(one.lively).toBe(false);
});

it("lets leaves float, and lets no flower grow under water", () => {
  const level = 3;
  const seasonal = createSeasonal(JAR, 5);
  seasonal.show({ leaves: 1, falls: true, flowers: 1, mushrooms: 1 }, ground, level);
  const lying = places(seasonal.group);
  expect(lying.length).toBeGreaterThan(100);
  for (const { y } of lying) expect(y).toBeCloseTo(level, 1);
});

it("takes the shorter way round the year", () => {
  expect(shortest(3, 0)).toBe(1);
  expect(shortest(0, 3)).toBe(-1);
  expect(shortest(2, 1)).toBe(-1);
  expect(shortest(1, 3)).toBe(2);
});

it("lets ice grow from autumn to winter, and melt again", () => {
  const ice = (year: number) => atSeason(landscapeOf("forest-pool"), year).ice ?? 0;
  expect([1, 2, 2.5, 3, 3.5, 4].map(ice)).toEqual([0, 0, 0.5, 1, 0.5, 0]);
  // A reef has no winter, and its water stays open.
  expect(atSeason(landscapeOf("sunken-reef"), 3).ice).toBeUndefined();
});
