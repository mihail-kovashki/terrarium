import * as THREE from "three";
import type { Bed } from "./sim/layers";
import { createArrangeKeys } from "./app/arrangeKeys";
import { createArrangeTool } from "./app/arrangeTool";
import { createAutosave } from "./app/autosave";
import { createClipboard } from "./app/clipboard";
import { createPrecise } from "./app/precise";
import { createExactPanel } from "./app/exactPanel";
import { createHandles } from "./app/handles";
import { createGestures } from "./app/gestures";
import { createGroundBar } from "./app/groundBar";
import { createHelp } from "./app/help";
import { createHourControl } from "./app/hourControl";
import { createSeasonControl } from "./app/seasonControl";
import { createItemBar } from "./app/itemBar";
import { createJarMenu, newSeed } from "./app/jarMenu";
import { offerNamed, offers } from "./app/offers";
import { followOtherTabs } from "./app/otherTabs";
import { createKeptViews } from "./app/keptViews";
import { createPhotoMode } from "./app/photoMode";
import { createPace } from "./app/pace";
import { createPicker } from "./app/pointer";
import { createShelf } from "./app/shelf";
import { createLayerBar } from "./app/layerBar";
import { createLayerTool } from "./app/layerTool";
import { createSoilTool } from "./app/soilTool";
import { createSounds } from "./app/sound";
import { pictured, plantAsPictured } from "./app/planting";
import { openJar } from "./app/storage";
import { createSteps } from "./app/steps";
import { drawEvery } from "./app/stir";
import type { Moment } from "./app/film";
import { createTimeControl } from "./app/timeControl";
import { createViews } from "./app/views";
import { readTryouts, showTryouts } from "./app/tryouts";
import { createVisitors } from "./app/visitors";
import { createWaterControl } from "./app/waterControl";
import { isWinter, landscapeOf, waterOf } from "./landscape";
import { groundHeight } from "./sim/ground";
import { createWatchLife } from "./app/watchLife";
import { createAir } from "./render/air";
import { createOrbitCamera } from "./render/camera";
import { createCarpetView } from "./render/carpet";
import { atHour } from "./render/daylight";
import { createFireflies } from "./render/fireflies";
import { createFish } from "./render/fish";
import { createDewView } from "./render/dew";
import { createMister } from "./app/mister";
import { createDew, dampnessOf, dewAtHour } from "./sim/dew";
import { createGlass, setRain, stepRain } from "./render/glass";
import { ItemsView } from "./render/items";
import { createScatterView } from "./render/scatter";
import { createRipple } from "./render/ripple";
import { createSoilView } from "./render/soil";
import { createLamps } from "./render/lamps";
import { setMoonlight } from "./render/moonlight";
import { blow, dressItems, dryItems, loadModels, setItemsWater, wetItems } from "./render/shape";
import { createSeasonal } from "./render/seasonal";
import { atSeason, hasSeasons } from "./render/seasons";
import { createShade } from "./render/shade";
import { createStage, needsLightWords } from "./render/stage";
import { groundChange, History, placedChange, setLandscape, together, type Change } from "./sim/history";
import { findItem, plantsIn, reachOf, rocksIn } from "./sim/items";
import { soilHeight } from "./sim/soil";
import { standingWater } from "./sim/water";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;

const jar = openJar(() => window.localStorage, Date.now(), newSeed());
const { state } = jar;
const { vessel } = state.soil;
const autosave = createAutosave(() => jarMenu.saved(jar.save(state)));
const jarMenu = createJarMenu(jar, autosave.stop, (name) => {
  settle();
  if (name === state.landscape) return;
  record(setLandscape(state, name), "Changed the landscape");
  showLandscape();
}, () => tryouts.on("tank"), () => shelf.see(), () => tryouts.on("layers"));
jarMenu.saved(jar.save(state));
followOtherTabs(autosave.stop);
const tryouts = readTryouts(() => window.localStorage, window.location.search);
const history = new History();
/** For players who asked their computer for less movement. */
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const sounds = createSounds(() => window.localStorage);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const stage = createStage(renderer, vessel);
const { scene } = stage;
const soilView = createSoilView(state.soil);
soilView.lay(state.layers, state.lines);
const itemsView = new ItemsView(state);
const air = createAir(state.soil);
const scatterView = createScatterView();
const carpet = createCarpetView(vessel);
const lamps = createLamps();
const ripple = createRipple(vessel);
itemsView.onLand = (item) => {
  const { water } = itemsView;
  if (water === undefined || itemsView.footOf(item) > water + 0.001) return sounds.land(item.kind, item.scale);
  sounds.splash(item.scale);
  if (!calm.matches && (inSeason.ice ?? 0) < 0.5) ripple.start(item.x, water, item.z, item.scale);
};
const glass = createGlass(vessel);
// Tufts and pebbles are too small to be missed in the water.
air.leaveOut([glass, ripple.mesh, carpet.mesh, scatterView.group]);
scene.add(soilView.mesh, carpet.mesh, scatterView.group, itemsView.group, lamps.group, air.group, ripple.mesh, glass);
const shade = createShade(renderer, scene, vessel);

const orbit = createOrbitCamera(canvas, state.view, vessel);
orbit.controls.addEventListener("change", () => {
  state.view = orbit.view();
  autosave.changed();
});

// Tools

const shapeButton = document.querySelector<HTMLButtonElement>("#shape")!;
const soundButton = document.querySelector<HTMLButtonElement>("#sound")!;
const hint = document.querySelector<HTMLElement>("#hint")!;
const pick = createPicker(canvas, orbit.camera);

const spoken = document.querySelector<HTMLElement>("#spoken")!;
/** Says something to whoever listens to the page instead of looking at it. */
function announce(text: string) {
  spoken.textContent = text;
}

function record(change: Change, label: string) {
  history.record(change, label);
  announce(label);
  refreshBar();
  autosave.changed();
}

const precise = createPrecise({
  canvas,
  orbit,
  state,
  items: itemsView,
  arrange: () => arrange,
  under,
  guides: soilView.guides,
  offer: offerNamed,
  fetch: loadModels,
});

const arrange = createArrangeTool({
  canvas,
  camera: orbit.camera,
  state,
  view: itemsView,
  fetch: loadModels,
  clipboard: createClipboard(() => window.localStorage),
  pick,
  record,
  snap: precise.snap,
  plan: precise.plan,
  change() {
    const chosen = findItem(state, arrange.selected ?? -1);
    rake();
    soilView.ring(chosen ? { x: chosen.x, z: chosen.z, radius: reachOf(chosen) + 0.05 } : null);
    refreshBar();
    autosave.changed();
  },
});
const exactPanel = createExactPanel(arrange, precise.sizeOf);
const handles = createHandles(arrange, itemsView, orbit.camera, precise.snapTurn);
const arrangeKey = createArrangeKeys(arrange, orbit.camera, precise.toggle);

/** The ground, for the tools that work on it. */
const bedNow = (): Bed => ({ soil: state.soil, layers: state.layers, scatter: state.scatter, lines: state.lines });
const onGround = {
  canvas,
  view: soilView,
  pick,
  bed: bedNow,
  allows: (soil: Bed["soil"]) => itemsView.allows(soil),
  change({ soil, layers, scatter, lines }: Bed) {
    if (soil !== state.soil) {
      soilView.update(soil);
      air.update(soil);
      dew?.cover(soil, itemsView.water);
    }
    Object.assign(state, { soil, layers, scatter, lines });
    soilView.lay(layers, lines);
  },
  moved: sounds.soil,
  finish: (before: Bed, what: string) => record(groundChange(before, bedNow()), what),
};
const soilTool = createSoilTool({ ...onGround, camera: orbit.camera });
/** Only with the experiment "layers": layers poured at the glass, and a stick to draw in them. */
const layerTool = createLayerTool(onGround);
const layerBar = createLayerBar(layerTool, orbit.raise);
const layersButton = document.querySelector<HTMLButtonElement>("#pour-layers")!;
layersButton.hidden = !tryouts.on("layers");
layersButton.addEventListener("click", () => pourLayers(true));

/** Shows the layers from the side to pour and draw in them, or puts everything back. */
function pourLayers(on: boolean) {
  if (layersButton.hidden) return;
  shapeSoil(false);
  if (!on) return;
  layerTool.active = true;
  // From above, there is little of them to see.
  if (orbit.view().polar < 1.25) orbit.travel({ polar: 1.38 });
  refreshBar();
}

const groundBar = createGroundBar(soilTool, (pixels) => orbit.raise(pixels > 0 && (tryouts.on("layers") || tryouts.on("dew")) ? pixels + 36 : pixels));

const help = createHelp();
/** An aquarium is nothing without water, so there the level can always be set. */
const hasWater = tryouts.on("water") || vessel.water !== undefined;

/** Shows the water where it stands now. With the experiment off, a level the player set in a jar is kept and not used. */
function showWater() {
  const level = standingWater(state.soil, hasWater ? state.water : null, waterOf(landscapeOf(state.landscape)));
  if (level !== itemsView.water) ripple.stop();
  itemsView.water = level;
  air.setLevel(level);
  soilView.setWater(level);
  setItemsWater(level);
  dew?.cover(state.soil, level);
  waterControl?.refresh();
}
const waterControl = hasWater
  ? createWaterControl({ state, level: () => itemsView.water, change: showWater, record })
  : undefined;

/** What the pointer is on, if it is on anything in the jar. */
function under(event: MouseEvent) {
  const ray = pick(event);
  const ground = ray.intersectObject(soilView.mesh)[0];
  const item = itemsView.pick(ray);
  return item && (!ground || ray.ray.origin.distanceTo(item.point) < ground.distance) ? item.point : ground?.point;
}

const views = createViews({
  canvas,
  orbit,
  state,
  items: itemsView,
  selected: () => arrange.selected,
  under,
  free: () => !photoMode.open && !soilTool.active && !layerTool.active && !mister?.active && !arrange.carrying,
});
createKeptViews(orbit, state);
const photoMode = createPhotoMode({
  renderer,
  scene,
  orbit,
  state,
  under,
  opening: () => shapeSoil(false),
  filmed: tryouts.on("film")
    ? {
        shows(name) {
          const own = landscapeOf(state.landscape);
          if (name === "year") return hasSeasons(own);
          // Some places are dark at any hour.
          return name === "turn" || atHour(inSeason, 0).look !== inSeason;
        },
        show(moment, seconds) {
          filmClock = (filming ? filmClock : drift) + seconds;
          const before = filming;
          filming = moment;
          if (moment.year !== undefined) showSeason();
          else if (moment.hour !== undefined || !before) showLight();
          stir(filmClock);
          fireflies?.step(plantsIn(state), dark, seconds);
          fish?.step(waterForFish(), seconds);
        },
        rest() {
          filming = undefined;
          showSeason();
          stir(drift);
        },
      }
    : undefined,
});

const itemBar = createItemBar({
  carrying: () => arrange.carrying,
  take: (...given) => {
    mist(false);
    return arrange.take(...given);
  },
  letGo: () => shapeSoil(false),
  drop: arrange.drop,
  fetch: ({ models }) => loadModels(models),
});

/** Only with the experiment "dew": a breath of water on the glass, and a mister. An aquarium is under water, so it has neither. */
const dew = tryouts.on("dew") && vessel.water === undefined ? createDew(vessel, state.seed) : undefined;
const dewView = dew && createDewView(vessel, dew);
const mister =
  dew &&
  createMister({
    canvas,
    camera: orbit.camera,
    vessel,
    glass,
    items: itemsView,
    dew,
    pick,
    wet: (place, seconds) => wetItems(place, seconds * 1.6),
    sprays: sounds.spray,
  });
if (mister) scene.add(mister.points);
const mistButton = document.querySelector<HTMLButtonElement>("#mist")!;
mistButton.hidden = !mister;
mistButton.addEventListener("click", () => mist(true));

/** Takes the mister in hand, or puts it back. */
function mist(on: boolean) {
  if (!mister) return;
  if (on) shapeSoil(false);
  mister.active = on;
  refreshBar();
}

/** Dew follows the hour and what is in the jar. Places where it is always dry have none. */
let onLeaves = 0;
function gatherDew() {
  // The glass stays as it is while a film shows other hours.
  if (!dew || filming) return;
  const { group } = landscapeOf(state.landscape);
  const now = new Date();
  const hour = hours?.hour() ?? now.getHours() + now.getMinutes() / 60;
  // It would be frozen in the winter that a season brings.
  const frozen = "leaves" in inSeason && isWinter(inSeason);
  const amount = frozen || group === "Dry places" || group === "Far places" ? 0 : dewAtHour(hour) * dampnessOf(state, itemsView.water);
  dew.settle(amount);
  onLeaves = amount * 0.5;
}

/** Raked lines flow around the rocks, wherever they are by now. */
function rake() {
  soilView.rakeAround(rocksIn(state));
}

/** What a film is showing, while one is being made. Everything else goes on from where it was. */
let filming: Moment | undefined;
let filmClock = 0;

/** Only with the experiment "day": the hour the light follows, and what comes out at night. A film has nights as well. */
const hours = tryouts.on("day") ? createHourControl(showLight) : undefined;
const fireflies =
  hours || tryouts.on("film")
    ? createFireflies(
        vessel,
        state.seed,
        { topOf: (id, target) => itemsView.topOf(id, target), heightAt: (x, z) => Math.max(soilHeight(state.soil, x, z), itemsView.water ?? 0) },
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      )
    : undefined;
if (fireflies) scene.add(fireflies.points);
/** Only with the experiment "seasons": the time of the year, and what it lays in the jar. */
const seasons = tryouts.on("seasons") ? createSeasonControl(() => window.localStorage, state.seed, () => calm.matches) : undefined;
const seasonal = seasons || tryouts.on("film") ? createSeasonal(vessel, state.seed) : undefined;
if (seasonal) scene.add(seasonal.group);
/** The jar's landscape, in its season. */
let inSeason: ReturnType<typeof atSeason>;
/** A few fish come by themselves, as soon as there is water enough. */
const fish = hasWater ? createFish(state.seed) : undefined;
if (fish) scene.add(fish.mesh);
const waterForFish = () => {
  const { water: level } = itemsView;
  const { tops } = itemsView.lying;
  return level === undefined ? undefined : { vessel, level, floor: (x: number, z: number) => groundHeight(tops, x, z) };
};

let dark = 0;
/** Glowing specks of the landscape's own fade by day. */
let speckLight = 1;

let raining = false;
let windy = false;
let stirEvery = 0;

/** Dresses everything for the jar's landscape. Nothing in the jar is touched. */
function showLandscape() {
  const look = landscapeOf(state.landscape);
  seasons?.offer(hasSeasons(look));
  fish?.dress(look);
  setRain(look.rain ?? 0);
  canvas.style.filter = look.filter ?? "";
  raining = !!look.rain;
  windy = look.wind?.strength !== 0;
  rake();
  showSeason();
  showWater();
  itemBar.offer(offers(state.landscape));
}

/** Shows the landscape in its season, or as it was made when that is not being tried. */
function showSeason() {
  const own = landscapeOf(state.landscape);
  const year = filming?.year ?? seasons?.year;
  inSeason = year === undefined ? own : atSeason(own, year);
  soilView.dress(inSeason);
  // A year in a few seconds would be a lot to hear.
  if (!filming) {
    sounds.setGround(inSeason.ground.sound);
    sounds.setPlace(inSeason.sounds);
  }
  stirEvery = drawEvery(inSeason);
  showLight();
}

/** Lights the landscape: as it was made, or as it is at this hour when that is being tried. */
function showLight() {
  const own = inSeason;
  const hour = filming?.hour ?? hours?.hour();
  const day = hour === undefined ? undefined : atHour(own, hour);
  if (day) stage.light(day);
  else stage.dress(own);
  const look = day?.look ?? own;
  // A landscape that is dark at any hour was made to look right as it is.
  setMoonlight(day && look !== own ? day.night : 0);
  air.dress(look);
  dressItems(look, vessel);
  lamps.dress(look);
  gatherDew();
  dark = day?.fireflies ?? 0;
  speckLight = day && own.specks?.glow ? Math.max(day.night, 0.2) : 1;
  // Words stand at the top of the screen, and the hint at the bottom.
  document.body.dataset.tone = needsLightWords(look, "top") ? "dark" : "light";
  document.body.dataset.foot = needsLightWords(look, "bottom") ? "dark" : "light";
}
showLandscape();

/** Whether any of the tools behind Ground is in hand. */
const onTheGround = () => soilTool.active || layerTool.active || (mister?.active ?? false);

/** The brushes, the layers and the mister share one button. Which of them is meant shows on top of the bar that is open. */
function showKinds() {
  const kinds = document.querySelector<HTMLElement>("#ground-kinds")!;
  const misting = document.querySelector<HTMLElement>("#misting")!;
  misting.hidden = !mister?.active;
  kinds.hidden = layersButton.hidden && mistButton.hidden;
  document.querySelector("#shape-ground")!.setAttribute("aria-pressed", String(soilTool.active));
  const home = soilTool.active ? document.querySelector("#ground")! : layerTool.active ? document.querySelector("#layers")! : misting;
  if (kinds.parentElement === home) return;
  const focused = kinds.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
  home.prepend(kinds);
  focused?.focus();
}

function refreshBar() {
  shapeButton.setAttribute("aria-pressed", String(onTheGround()));
  showKinds();
  layersButton.setAttribute("aria-pressed", String(layerTool.active));
  groundBar.refresh();
  layerBar.refresh();
  waterControl?.refresh();
  itemBar.refresh();
  steps.refresh();
  soundButton.setAttribute("aria-pressed", String(!sounds.muted));
  hint.hidden = state.items.length > 0 || arrange.carrying !== undefined || onTheGround();
}

/** Ends whatever is being dragged, so that a key pressed meanwhile starts from a finished step. */
function settle() {
  soilTool.settle();
  layerTool.settle();
  waterControl?.settle();
  arrange.settle();
}

function shapeSoil(on: boolean) {
  settle();
  mist(false);
  layerTool.active = false;
  soilTool.active = on;
  arrange.letGo();
}

const steps = createSteps(history, (position) => {
  settle();
  const { landscape } = state;
  history.go(state, position);
  if (state.landscape !== landscape) showLandscape();
  else showWater();
  soilView.update(state.soil);
  soilView.lay(state.layers, state.lines);
  air.update(state.soil);
  arrange.refresh();
});

/** All the jars side by side. */
const shelf = createShelf({
  renderer,
  current: state,
  shelf: () => jar.shelf(Date.now()),
  take: jarMenu.take,
  startNew: jarMenu.choose,
  opening: () => shapeSoil(false),
  closed: showLandscape,
});
document.querySelector("#see-shelf")!.addEventListener("click", () => {
  document.querySelector<HTMLDetailsElement>(".jar")!.open = false;
  // Without the shelf, the chooser still has a list of all jars.
  if (!shelf.see()) jarMenu.choose();
});

const gestures = createGestures({
  canvas,
  orbit,
  interrupt() {
    soilTool.cancel();
    layerTool.cancel();
    arrange.cancel();
  },
});

/** For who would rather change a planted jar than start with bare ground. It is one step, so one undo takes it out. */
async function startPlanted() {
  const { landscape } = state;
  const planting = pictured(landscape);
  await planting.load();
  // Meanwhile the player may have begun, or gone somewhere else.
  if (hint.hidden || state.landscape !== landscape) return;
  const ids = plantAsPictured(state, itemsView, planting);
  record(together(ids.map(placedChange)), "Planted as in the picture");
  arrange.refresh();
}
document.querySelector("#plant-pictured")!.addEventListener("click", () => void startPlanted());
document.querySelector("#other-landscape")!.addEventListener("click", jarMenu.choose);

// Listening on the way down lets a press on the soil or an item keep the camera still.
canvas.addEventListener(
  "pointerdown",
  (event) => {
    if (event.button !== 0 || gestures.active) return;
    const taken = precise.press(event) || mister?.press(event) || (layerTool.active ? layerTool.press(event) : soilTool.active ? soilTool.press(event) : arrange.press(event));
    if (!taken) return;
    orbit.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  },
  { capture: true },
);
window.addEventListener("pointermove", (event) => {
  if (gestures.active) return;
  precise.move(event);
  if (mister?.active) return mister.move(event);
  if (layerTool.active) return layerTool.move(event);
  if (soilTool.active) soilTool.move(event);
  else arrange.move(event);
});
for (const end of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(end, (event) => {
    if (gestures.active) return;
    precise.release(event);
    mister?.release(event);
    if (layerTool.active) layerTool.release(event);
    else if (soilTool.active) soilTool.release(event);
    else arrange.release(event);
    orbit.controls.enabled = true;
  });
}

// Ctrl and a click would otherwise open the browser's menu on a Mac.
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

shapeButton.addEventListener("click", () => shapeSoil(!onTheGround()));
document.querySelector("#shape-ground")!.addEventListener("click", () => shapeSoil(true));

function toggleSound() {
  sounds.setMuted(!sounds.muted);
  refreshBar();
}
soundButton.addEventListener("click", toggleSound);

const ARROWS: Record<string, [right: number, down: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Keys for the jar itself: to look around, to move the brush, and to go from thing to thing. */
function lookKey(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.target instanceof HTMLInputElement) return false;
  const arrow = ARROWS[event.key];
  // On a button, Space presses that button.
  const onJar = event.target === canvas || event.target === document.body;
  if (mister?.active && event.key === " " && onJar) {
    mister.puff();
    return true;
  }
  if (soilTool.active) {
    if (event.key === " " && onJar) {
      soilTool.pressCursor();
      return true;
    }
    if (!arrow) return false;
    const { azimuth } = orbit.view();
    const [right, near] = [arrow[0] * 0.06, arrow[1] * 0.06];
    soilTool.moveCursor(right * Math.cos(azimuth) + near * Math.sin(azimuth), near * Math.cos(azimuth) - right * Math.sin(azimuth));
    return true;
  }
  if (event.key === "n" || event.key === "N") {
    announce(arrange.step(event.key === "n" ? 1 : -1) ?? "The jar is empty");
    return true;
  }
  if (arrange.chosen.length > 0) return false;
  if (arrow) orbit.nudge(arrow[0] * 0.12, arrow[1] * 0.08, 1);
  else if (event.key === "-" || event.key === "=" || event.key === "+") orbit.nudge(0, 0, event.key === "-" ? 1.1 : 1 / 1.1);
  else return false;
  return true;
}
window.addEventListener("keyup", (event) => {
  if (event.key === " " && soilTool.active) soilTool.settle();
});

window.addEventListener("keydown", (event) => {
  // Typing a number should do nothing else.
  if (event.target instanceof HTMLInputElement && event.target.type === "number") {
    if (event.key === "Escape") event.target.blur();
    return;
  }
  if (event.defaultPrevented) return;
  if (!event.metaKey && !event.ctrlKey && (shelf.key(event) || photoMode.key(event))) return;
  if (lookKey(event)) {
    event.preventDefault();
    return;
  }
  if (!soilTool.active && !layerTool.active && arrangeKey(event)) {
    event.preventDefault();
  } else if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() !== "z") return;
    event.preventDefault();
    steps.by(event.shiftKey ? 1 : -1);
  } else if (event.key === "Escape") {
    itemBar.close();
    steps.close();
    shapeSoil(false);
  } else if (soilTool.active && groundBar.key(event)) return;
  else if (views.key(event)) return;
  else if (event.key === "s") shapeSoil(!soilTool.active);
  else if (event.key === "b") pourLayers(!layerTool.active);
  else if (event.key === "w") mist(!mister?.active);
  else if (event.key === "m") toggleSound();
  else if (event.key === "?") help.showModal();
  else if (event.key === "Delete" || event.key === "Backspace") {
    settle();
    arrange.remove();
  }
});
refreshBar();

// Drawing

const pace = createPace(() => resize());

function resize() {
  renderer.setPixelRatio(pace.sharpness());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  orbit.fit(window.innerWidth / window.innerHeight);
}
window.addEventListener("resize", resize);
resize();

const time = createTimeControl(state, () => autosave.changed());

showTryouts(tryouts, () => {
  // The address would otherwise win over the switch.
  window.history.replaceState(null, "", window.location.pathname);
  window.location.reload();
});

const watchLife = createWatchLife({
  state,
  view: itemsView,
  orbit,
  settle() {
    shapeSoil(false);
    itemBar.close();
  },
  done: arrange.refresh,
});
if (tryouts.on("grow")) watchLife.show();

// None of them can swim.
const visitors = tryouts.on("visitors") && vessel.water === undefined ? createVisitors(state, itemsView, time.skipped) : undefined;
if (visitors) scene.add(visitors.group);

/** Anything the player does may change the picture, so it is drawn for this long afterwards. */
const AFTER_INPUT_MS = 300;
/** A still jar is drawn this often, in case of something that nobody announced. */
const STILL_MS = 1000;
/** Snow, fireflies and plants in the wind move for this long after the player last did something, and then rest. */
const LIVELY_MS = 60_000;
const SETTLE_MS = 6000;
/** Fireflies drift slowly enough for about 20 pictures a second. A little less than 50, because frames never come exactly on time. */
const FIREFLIES_MS = 45;
/** Once nobody has touched the page for a minute, half as many pictures will do. After ten, the fireflies go to sleep until someone is back. */
const UNWATCHED = { after: 60_000, every: 95, asleep: 600_000 };
/** Fish beat their tails too quickly for fewer than 30 pictures a second. */
const FISH_FRAME_MS = 32;
/** So do drops running down the glass. */
const DEW_FRAME_MS = 32;
let touched = performance.now();
let drawn = -Infinity;
let lit = performance.now();
for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "keydown", "click", "resize", "focus"]) {
  window.addEventListener(type, () => void (touched = performance.now()), { capture: true, passive: true });
}

// The frame around the jar is for who goes from place to place with Tab, and not for a key pressed after a click.
window.addEventListener("keydown", ({ key }) => void (key === "Tab" && (document.body.dataset.tabbing = "")), { capture: true });
window.addEventListener("pointerdown", () => void delete document.body.dataset.tabbing, { capture: true });

let drift = 0;
/** Moves everything that drifts, falls or sways to where it is at this time, in seconds. */
function stir(time: number) {
  air.step(time, speckLight);
  if (seasonal) {
    const { water, lying: { tops } } = itemsView;
    const strewn = "strewn" in inSeason ? inSeason.strewn : undefined;
    seasonal.show(strewn, tops, water);
    seasonal.step(time, strewn, tops, water);
  }
  stepRain(time);
  blow(time);
}
let swum = 0;
let gathered = -Infinity;
let sinceDew = 0;
let dried = performance.now();
let last = performance.now();
renderer.setAnimationLoop((now) => {
  // After a long pause, such as a hidden tab, carry on as if no time had passed.
  const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  time.step(Date.now(), seconds);
  if (shelf.open) return;
  if (photoMode.open) return photoMode.step(orbit.step(seconds));
  const watching = watchLife.step(seconds);
  const turning = watching || orbit.step(seconds);
  const shaping = layerTool.step(seconds) || soilTool.step(seconds);
  const moving = itemsView.step(state.soil, seconds);
  const turningYear = seasons?.step(seconds) ?? false;
  if (turningYear) showSeason();
  const falling = scatterView.step(state.scatter, itemsView.lying.tops);
  carpet.step(state.layers, itemsView.lying.tops);
  lamps.follow(itemsView.group, state);
  // The jar of long ago had none of today's visitors.
  if (visitors) visitors.group.visible = !watching;
  const visiting = !watching && (visitors?.step(Date.now(), shaping || moving) ?? false);
  // It all comes to rest over a few seconds. Time then stands still for it, or it would jump at every slow tick.
  const awake = calm.matches ? 0 : Math.min(Math.max((LIVELY_MS - (now - touched)) / SETTLE_MS, 0), 1);
  const lively = air.lively || seasonal?.lively || raining || fish?.out || (windy && plantsIn(state).length > 0);
  const floating = lively && awake > 0 && now - drawn >= (fish?.out ? FISH_FRAME_MS : stirEvery);
  drift += seconds * awake;
  stir(drift);
  const spreading = ripple.step(seconds);
  const misting = mister?.step(seconds) ?? false;
  if (dew && now - gathered >= STILL_MS) {
    gathered = now;
    gatherDew();
    dryItems((now - dried) / 1000, onLeaves);
    dried = now;
  }
  sinceDew += seconds;
  if (dew && (sinceDew >= DEW_FRAME_MS / 1000 || misting)) {
    dewView?.show(dew.step(sinceDew, awake > 0));
    sinceDew = 0;
  }
  const dropping = !!dew && dew.runs.length > 0 && awake > 0 && now - drawn >= DEW_FRAME_MS;
  const quiet = now - touched;
  const rest = !fireflies?.out ? STILL_MS : quiet > UNWATCHED.after ? UNWATCHED.every : FIREFLIES_MS;
  if (!turning && !turningYear && !shaping && !falling && !moving && !spreading && !visiting && !floating && !misting && !dropping && quiet > AFTER_INPUT_MS && now - drawn < rest) return;
  if (hours && now - lit >= STILL_MS) {
    lit = now;
    showLight();
  }
  fireflies?.step(plantsIn(state), quiet > UNWATCHED.asleep ? 0 : dark, Math.min((now - drawn) / 1000, 0.2));
  fish?.step(watching ? undefined : waterForFish(), Math.min(drift - swum, 0.2));
  swum = drift;
  // The shade under things only changes when one of them does.
  if (moving || (!turning && now - touched <= AFTER_INPUT_MS)) shade.update();
  if (now - drawn < 200) pace.frame(now - drawn);
  drawn = now;
  handles.follow();
  exactPanel.refresh();
  precise.follow();
  renderer.render(scene, orbit.camera);
});

if (import.meta.env.DEV) {
  Object.assign(window, { terrarium: { renderer, scene, orbit, state } });
}
