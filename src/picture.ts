/**
 * One landscape with its sample planting, for pictures. Only the dev server
 * serves it, and `npm run pictures` takes the pictures.
 *
 * With &visitors=3 it shows who visits on day 3, and &near=0 goes close to the first of them.
 * &vessel=tank puts it in another vessel. &at=600 is the second of the day.
 *
 * /picture.html?landscape=forest&empty&close&polar=1.2&azimuth=0.45&distance=6.4
 * &hour=23 shows it at that hour, as the experiment with day and night does.
 */
import * as THREE from "three";
import { offers } from "./app/offers";
import { isWinter, landscapeOf, newJar, waterOf } from "./landscape";
import { createAir } from "./render/air";
import { atHour } from "./render/daylight";
import { groundHeight } from "./sim/ground";
import { createFish } from "./render/fish";
import { createFireflies } from "./render/fireflies";
import { createGlass, loadGlass, setRain, stepRain } from "./render/glass";
import { ItemsView } from "./render/items";
import { createLamps } from "./render/lamps";
import { loadModels, dressItems, setItemsWater } from "./render/shape";
import { createCarpetView } from "./render/carpet";
import { createScatterView } from "./render/scatter";
import { createSoilView } from "./render/soil";
import { createStage } from "./render/stage";
import { VisitorsView } from "./render/visitors";
import { MATURE_MS } from "./sim/growth";
import { nextItem, placeItem, placementOf, plantsIn, rocksIn } from "./sim/items";
import { soilHeight } from "./sim/soil";
import { placeIn } from "./sim/terrain";
import { standingWater } from "./sim/water";
import { VESSELS } from "./sim/vessels";
import { visitorsOf } from "./sim/visitors";

const params = new URLSearchParams(location.search);
const name = params.get("landscape") ?? "forest";
const landscape = landscapeOf(name);
const { first, more } = offers(name);
const all = [...first, ...more];

const state = newJar(name, Number(params.get("seed") ?? 7), 0, VESSELS.get(params.get("vessel") ?? "jar"));
const { vessel } = state.soil;
const planting = params.has("empty") ? [] : landscape.sample;
const wanted = planting.map(([offer, x, z, scale = 1, turn]) => {
  const shape = all.find((one) => one.models.includes(offer));
  const found = shape ? { ...shape, models: [offer] } : all.find((one) => one.name === offer);
  if (!found) throw new Error(`${offer} is unknown`);
  return { found, x, z, scale, turn };
});
await Promise.all([loadGlass(), loadModels(wanted.flatMap(({ found }) => found.models))]);
const items = new ItemsView(state);
for (const { found, x, z, scale, turn } of wanted) {
  const item = nextItem(
    state,
    found.kind,
    { ...placeIn(vessel, x, z), scale, ...(turn !== undefined && { turn: turn + vessel.front }) },
    found.models,
  );
  item.age = item.age === 0 && found.models.length === 0 ? MATURE_MS * Number(params.get("age") ?? 0.75) : 0;
  // As if put down by hand, so that nothing perches where the game would let it slide off.
  Object.assign(item, items.placeInHand(item, placementOf(item)));
  placeItem(state, item);
  items.sync(state);
  items.step(state.soil, 0);
}

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
canvas.style.filter = landscape.filter ?? "";
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);

const stage = createStage(renderer);
const hour = params.get("hour");
const day = hour === null ? undefined : atHour(landscape, Number(hour));
if (day) stage.light(day);
else stage.dress(landscape);
const soil = createSoilView(state.soil);
soil.lay(state.layers);
soil.dress(landscape);
const air = createAir(state.soil);
air.dress(day?.look ?? landscape);
dressItems(landscape, vessel);
setRain(landscape.rain ?? 0);
stepRain(7);
soil.rakeAround(rocksIn(state));
// &water=0.55 sets a level as the player would.
const level = standingWater(state.soil, params.has("water") ? Number(params.get("water")) : null, waterOf(landscape));
items.water = level;
air.setLevel(level);
soil.setWater(level);
setItemsWater(level);
const glass = createGlass(vessel);
air.leaveOut([glass]);
stage.scene.add(soil.mesh, items.group, air.group, glass);
for (let i = 0; i < 400 && items.step(state.soil, 0.05); i++);
const scatter = createScatterView();
scatter.step(state.scatter, items.lying.tops);
const carpet = createCarpetView(state.soil.vessel);
carpet.step(state.layers, items.lying.tops);
stage.scene.add(scatter.group, carpet.mesh);
const lamps = createLamps();
lamps.dress(landscape);
items.group.updateMatrixWorld(true);
lamps.follow(items.group, state);
stage.scene.add(lamps.group);

if (vessel.water !== undefined) {
  const fish = createFish(state.seed);
  fish.dress(landscape);
  const { tops } = items.lying;
  if (level !== undefined) {
    const pool = { vessel, level, floor: (x: number, z: number) => groundHeight(tops, x, z) };
    // &swim=20 shows where they are 20 seconds later.
    for (let t = 0; t <= Number(params.get("swim") ?? 0); t += 0.05) fish.step(pool, 0.05);
  }
  stage.scene.add(fish.mesh);
}

if (day) {
  const fireflies = createFireflies(vessel, state.seed, {
    topOf: (id, target) => items.topOf(id, target),
    heightAt: (x, z) => Math.max(soilHeight(state.soil, x, z), level ?? 0),
  });
  stage.scene.add(fireflies.points);
  for (let i = 0; i < 200; i++) fireflies.step(plantsIn(state), landscape.specks?.glow ? 0 : day.night, 0.05);
}

const close = params.has("close");
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 60);
const target = new THREE.Vector3(0, close ? 0.75 : vessel.view.at.y + 0.05, 0);
camera.position
  .setFromSphericalCoords(
    Number(params.get("distance") ?? (close ? 4 : 6.4 + (vessel.half.x - 1.145) * 3.6)),
    Number(params.get("polar") ?? (close ? 1.18 : 1.2)),
    Number(params.get("azimuth") ?? vessel.view.azimuth),
  )
  .add(target);
camera.lookAt(target);
if (params.has("visitors")) {
  const visitors = new VisitorsView();
  const guests = visitorsOf(state, Number(params.get("visitors")), 0, isWinter(landscape), level);
  const at = Number(params.get("at") ?? 600);
  visitors.show(guests);
  stage.scene.add(visitors.group);
  visitors.step(state, items.lying, undefined, at, true, level);
  console.info(guests.map(({ kind }) => kind).join(", ") || "nobody", `on day ${params.get("visitors")}`);
  const near = visitors.group.children[Number(params.get("near") ?? NaN)];
  if (near) {
    camera.position.sub(target).setLength(Number(params.get("distance") ?? 0.7)).add(near.position);
    camera.near = 0.02;
    camera.updateProjectionMatrix();
    camera.lookAt(near.position);
  }
  Object.assign(window, { visitors: (time: number) => visitors.step(state, items.lying, undefined, time, true, level) });
}
renderer.setAnimationLoop(() => {
  renderer.render(stage.scene, camera);
  document.body.dataset.ready = String(renderer.info.render.triangles);
});
