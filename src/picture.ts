/**
 * One landscape with its sample planting, for pictures. Only the dev server
 * serves it, and `npm run pictures` takes the pictures.
 *
 * With &visitors=3 it shows who visits on day 3, and &near=0 goes close to the first of them.
 * &guests lets what is in the jar decide who comes, and &guests=misted does so after the mister.
 * &vessel=tank puts it in another vessel. &at=600 is the second of the day.
 *
 * /picture.html?landscape=forest&empty&close&polar=1.2&azimuth=0.45&distance=6.4
 * &zoom=1.1 comes closer, whatever the vessel.
 * &game=20 sees the jar from where the game shows it at first, moved up by 20 points and without its reflection.
 * &whole steps back until nothing sticks out at the top.
 * &season=2 shows it in autumn: 0 is spring, 1 is summer and 3 is winter.
 * &age=0.2 shows it at that part of its first two weeks, and &age=26 after a year.
 * &hour=23 shows it at that hour, as the experiment with day and night does.
 */
import * as THREE from "three";
import { PICTURED, pictured, plantAsPictured } from "./app/planting";
import { landscapeOf, newJar, vesselOf, waterOf } from "./landscape";
import { createAir } from "./render/air";
import { createOrbitCamera } from "./render/camera";
import { atHour } from "./render/daylight";
import { groundHeight } from "./sim/ground";
import { createFish } from "./render/fish";
import { createFireflies } from "./render/fireflies";
import { createGlass, loadGlass, setRain, stepRain } from "./render/glass";
import { ItemsView } from "./render/items";
import { createLamps } from "./render/lamps";
import { setMoonlight } from "./render/moonlight";
import { dressItems, setItemsWater } from "./render/shape";
import { createCarpetView } from "./render/carpet";
import { createScatterView } from "./render/scatter";
import { createSeasonal } from "./render/seasonal";
import { atSeason, seasonFelt, SEASONS } from "./render/seasons";
import { createSoilView } from "./render/soil";
import { createShade } from "./render/shade";
import { createStage, isAlwaysNight } from "./render/stage";
import { VisitorsView } from "./render/visitors";
import { letAge } from "./sim/growth";
import { plantsIn, rocksIn } from "./sim/items";
import { soilHeight } from "./sim/soil";
import { standingWater } from "./sim/water";
import { JAR } from "./sim/jar";
import { VESSELS } from "./sim/vessels";
import { visitorsOf } from "./sim/visitors";

const params = new URLSearchParams(location.search);
letAge(true);
const name = params.get("landscape") ?? "forest";
const landscape = atSeason(landscapeOf(name), Number(params.get("season") ?? 1));
const state = newJar(name, Number(params.get("seed") ?? 7), 0, VESSELS.get(params.get("vessel") ?? "") ?? vesselOf(name), params.has("art"));
const { vessel } = state.soil;
const items = new ItemsView(state);
const planting = pictured(name);
await Promise.all([loadGlass(vessel), params.has("empty") || planting.load()]);
if (!params.has("empty")) plantAsPictured(state, items, planting, Number(params.get("age") ?? PICTURED));

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
canvas.style.filter = landscape.filter ?? "";
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);

const stage = createStage(renderer, vessel);
const hour = params.get("hour");
const day = hour === null ? undefined : atHour(landscape, Number(hour));
if (day) stage.light(day);
else stage.dress(landscape);
setMoonlight(day && day.look !== landscape ? day.night : 0);
const soil = createSoilView(state.soil);
soil.lay(state.layers, state.lines, state.furrows);
soil.tread(state.trails, state.age);
soil.dress(landscape);
const air = createAir(state.soil, params.has("game"));
// In the game the reflection in water comes a little after the jar, so it is not in this picture.
if (params.has("game")) renderer.compileAsync = () => new Promise(() => {});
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
carpet.step(state.layers, items.lying.tops, soil.wornAt, false);
stage.scene.add(scatter.group, carpet.mesh);
if ("strewn" in landscape) {
  const seasonal = createSeasonal(vessel, state.seed);
  seasonal.show(landscape.strewn, items.lying.tops, level);
  seasonal.step(3, landscape.strewn, items.lying.tops, level);
  stage.scene.add(seasonal.group);
}
const lamps = createLamps();
lamps.dress(day?.look ?? landscape, day && day.look !== landscape ? day.night : 0);
items.group.updateMatrixWorld(true);
lamps.follow(items.group, state);
stage.scene.add(lamps.group);

if (vessel.water !== undefined || params.has("swim")) {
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
  for (let i = 0; i < 200; i++) fireflies.step(plantsIn(state), day.fireflies, 0.05);
}

createShade(renderer, stage.scene, vessel).update();

const close = params.has("close");
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 60);
const target = new THREE.Vector3(0, close ? 0.75 : vessel.view.at.y + 0.05 - (vessel.base ?? 0) * 0.6, 0);
camera.position
  .setFromSphericalCoords(
    Number(params.get("distance") ?? (close ? 4 : 6.4 + vessel.view.distance - JAR.view.distance + (vessel.closed ? 0.6 : 0))) / Number(params.get("zoom") ?? 1),
    Number(params.get("polar") ?? (close ? 1.18 : 1.2)),
    Number(params.get("azimuth") ?? vessel.view.azimuth),
  )
  .add(target);
camera.lookAt(target);
// &game sees the jar from where the game shows it at first.
if (params.has("game")) {
  const orbit = createOrbitCamera(canvas, vessel.view, vessel);
  orbit.fit(window.innerWidth / window.innerHeight);
  // Moved up by so many points, as the game does to make room for its tools.
  orbit.raise(Number(params.get("game")));
  orbit.step(9);
  camera.copy(orbit.camera);
}
if (params.has("whole")) {
  const tallest = new THREE.Vector3(0, new THREE.Box3().setFromObject(items.group).max.y, 0);
  camera.updateMatrixWorld();
  for (let i = 0; i < 40 && tallest.clone().project(camera).y > 0.92; i++) {
    camera.position.sub(target).multiplyScalar(1.01);
    target.y += 0.012;
    camera.position.add(target);
    camera.updateMatrixWorld();
  }
}
if (params.has("visitors")) {
  const visitors = new VisitorsView();
  const guests = visitorsOf(state, Number(params.get("visitors")), 0, seasonFelt(landscapeOf(name), SEASONS[Math.round(Number(params.get("season") ?? 1)) % 4]!), level, params.has("guests") ? { misted: params.get("guests") === "misted" } : undefined);
  const at = Number(params.get("at") ?? 600);
  visitors.dark = isAlwaysNight(landscape) ? 1 : (day?.night ?? 0);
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
