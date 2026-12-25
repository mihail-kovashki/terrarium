import { arrivalTrouble, arrived } from "./app/arrival";
import * as THREE from "three";
import { groundAt, type Bed } from "./sim/layers";
import { createArrangeKeys } from "./app/arrangeKeys";
import { createArrangeTool } from "./app/arrangeTool";
import { atHome } from "./app/atHome";
import { createAutosave } from "./app/autosave";
import { askedHow } from "./app/beginning";
import { createBench } from "./app/bench";
import { createComeBack } from "./app/comeBack";
import { createClipboard } from "./app/clipboard";
import { createPrecise } from "./app/precise";
import { createExactPanel } from "./app/exactPanel";
import { createHandles } from "./app/handles";
import { createGestures } from "./app/gestures";
import { createDay } from "./app/extras/day";
import { NOW, RESTS, type Extra, type Frame } from "./app/extras/extra";
import { createFilming, type Filming } from "./app/extras/film";
import { createFishInJar } from "./app/extras/fish";
import { createGiving } from "./app/giving";
import { sightOf } from "./app/sights";
import { createFullSize } from "./app/extras/fullSize";
import { createHands } from "./app/extras/hands";
import { createLife } from "./app/extras/life";
import { createSeasons } from "./app/extras/seasons";
import { createPlaceSounds } from "./app/extras/sounds";
import { createMomentSounds } from "./app/momentSounds";
import { createVisitors } from "./app/extras/visitors";
import { createGroundBar } from "./app/groundBar";
import { createGroundTools } from "./app/groundTools";
import { hourBrought, hourOf } from "./app/hourControl";
import { createKeys } from "./app/keys";
import { keepFocusTrail } from "./app/focusTrail";
import { forgetLook, keepLook } from "./app/lastLook";
import { createLately } from "./app/lately";
import { createLook } from "./app/look";
import { createHand } from "./app/hand";
import { createHelp } from "./app/help";
import { createCovers } from "./app/covers";
import { createCopyHint } from "./app/copyHint";
import { createItemBar } from "./app/itemBar";
import { copyName, createJarMenu, justBegun, newSeed, startsPlanted } from "./app/jarMenu";
import { keptPerJar } from "./app/kept";
import { createNearer } from "./app/nearer";
import { createNotice } from "./app/notice";
import { offerNamed, offers } from "./app/offers";
import { followOtherTabs, sayKeptAside } from "./app/otherTabs";
import { createKeptViews } from "./app/keptViews";
import { createPhotoMode } from "./app/photoMode";
import { layPrint } from "./app/prints";
import { copyJar } from "./app/aroundJar";
import { createPace } from "./app/pace";
import { createPicker } from "./app/pointer";
import { showFirstShelf } from "./app/firstShelf";
import { createShelf } from "./app/shelf";
import { extentsNow } from "./app/sight";
import { createLayerBar } from "./app/layerBar";
import { createLayerTool } from "./app/layerTool";
import { VERSION } from "./app/release";
import { createSoilTool } from "./app/soilTool";
import type { Scissors } from "./app/scissors";
import { createSounds } from "./app/sound";
import { PICTURED, pictured, plantAsPictured, YOUNG } from "./app/planting";
import { openJar } from "./app/storage";
import { findUnread, missingOnShelf, wordsAbout } from "./app/unread";
import { download } from "./app/download";
import { createResidents } from "./app/residents";
import { createSteps } from "./app/steps";
import { createTimeControl } from "./app/timeControl";
import { createViews } from "./app/views";
import { makeExtras, readTryouts, showTryouts } from "./app/tryouts";
import { createWaterControl } from "./app/waterControl";
import { landscapeOf, waterOf } from "./landscape";
import { seasonFelt } from "./render/seasons";
import { isComplete, isCovered, lift } from "./app/waiting";
import { treeInTray } from "./app/trees";
import { createWelcome } from "./app/welcome";
import { createWatchLife } from "./app/watchLife";
import { createAir } from "./render/air";
import { createOrbitCamera, narrowestFor } from "./render/camera";
import { createCarpetView } from "./render/carpet";
import { atHour } from "./render/daylight";
import { createGlass, stepRain } from "./render/glass";
import { ItemsView } from "./render/items";
import { createScatterView } from "./render/scatter";
import { createRipple } from "./render/ripple";
import { createSoilView } from "./render/soil";
import { grassOf } from "./render/groundShader";
import { createLamps } from "./render/lamps";
import { caughtUp, drawOnce, prepare, seenIn } from "./render/prepare";
import { rendererOn } from "./render/rehearse";
import { blow, loadModels, prepareModelsWith, setItemsWater, standIns, stirs } from "./render/shape";
import { createShade } from "./render/shade";
import { createStage, isAlwaysNight } from "./render/stage";
import { arrivalAge, turnedIn } from "./sim/arrival";
import { groundChange, History, placedChange, setLandscape, together, type Change } from "./sim/history";
import { letAge } from "./sim/growth";
import { findItem, plantsIn, reachOf, rocksIn } from "./sim/items";
import { standingWater } from "./sim/water";
import { askCalm } from "./render/calm";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
/** Figures strike a pose, and everything else has a shape. */
const POSES = /^ornament-(frog|hedgehog|mouse|tortoise)-/;

/** A jar that somebody sent, still wrapped. */
const arrival = arrived();
const jar = openJar(() => arrival?.store ?? window.localStorage, Date.now(), newSeed());
const { state } = jar;
const away = Date.now() - state.lastSeen;
const { vessel } = state.soil;
const autosave = createAutosave(() => jarMenu.saved(jar.save(atHome(state))));
const jarMenu = createJarMenu(jar, autosave.stop, (name) => {
  settle();
  if (name === state.landscape) return;
  record(setLandscape(state, name), "Changed the landscape");
  showLandscape();
}, () => tryouts.on("tank"), () => shelf.see(), () => tryouts.on("layers"), () => tryouts.on("young"));
jarMenu.saved(jar.save(atHome(state)));
followOtherTabs(autosave.stop, (since) => {
  const kept = jar.keepAside(atHome(state), since);
  if (kept === "not kept") jarMenu.saved(false);
  return kept;
});
const tryouts = readTryouts(() => window.localStorage, window.location.search);
letAge(tryouts.on("year"));
const history = new History();
/** For players who asked their computer for less movement. */
const calm = askCalm();
const sounds = createSounds(() => window.localStorage, tryouts.on("touch"));

const renderer = rendererOn(canvas);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
// When the graphics were taken away and come back, what was drawn once is gone, such as the light of the room.
canvas.addEventListener("webglcontextrestored", () => window.location.reload());

const stage = createStage(renderer, vessel);
const { scene } = stage;
const soilView = createSoilView(state.soil);
soilView.lay(state.layers, state.lines, state.furrows);
const itemsView = new ItemsView(state);
const air = createAir(state.soil, true);
const scatterView = createScatterView();
const carpet = createCarpetView(vessel);
const lamps = createLamps();
const ripple = createRipple(vessel);
itemsView.weighs = { falls: tryouts.on("hands"), shakes: tryouts.on("hands") && !calm.matches };
calm.addEventListener("change", () => (itemsView.weighs.shakes = tryouts.on("hands") && !calm.matches));
itemsView.onLand = (item, heft) => {
  hands?.landed(item, heft);
  const { water } = itemsView;
  if (water === undefined || itemsView.footOf(item) > water + 0.001) return sounds.land(item.kind, item.scale);
  sounds.splash(item.scale);
  if (!calm.matches && (look.now.ice ?? 0) < 0.5) ripple.start(item.x, water, item.z, item.scale);
};
const glass = createGlass(vessel);
// Tufts and pebbles are too small to be missed in the water.
air.leaveOut([glass, ripple.mesh, carpet.mesh, scatterView.group]);
scene.add(soilView.mesh, carpet.mesh, scatterView.group, itemsView.group, lamps.group, air.group, ripple.mesh, glass);
const shade = createShade(renderer, scene, vessel);

const orbit = createOrbitCamera(canvas, state.view, vessel);
orbit.controls.addEventListener("change", () => {
  state.view = orbit.home();
  autosave.changed();
});

// Tools

/** Only with the experiment "bench". It gathers the controls once all of them are there. */
let bench: ReturnType<typeof createBench> | undefined;
/** Only with the experiment "welcome". */
let welcome: ReturnType<typeof createWelcome> | undefined;

const soundButton = document.querySelector<HTMLButtonElement>("#sound")!;
const hint = document.querySelector<HTMLElement>("#hint")!;
/** While the jar is being planted as in its picture, there is nothing to offer. */
let planting = false;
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
  arrives: tryouts.on("nursery") ? arrivalAge : undefined,
  unfolds: () => !calm.matches,
  byHand: tryouts.on("hands"),
  pressedIn: (distance, { x, z }) => sounds.soil(distance, { tool: "spoon", on: groundAt(state, x, z) }),
  change() {
    const chosen = findItem(state, arrange.selected ?? -1);
    rake();
    soilView.ring(chosen ? { x: chosen.x, z: chosen.z, radius: reachOf(chosen) + 0.05 } : null);
    refreshBar();
    autosave.changed();
  },
});
const exactPanel = createExactPanel(arrange, precise.sizeOf);
const handles = createHandles(arrange, itemsView, orbit.camera, precise.snapTurn, tryouts.on("scissors") ? () => void takeScissors() : undefined);
const arrangeKey = createArrangeKeys(arrange, orbit.camera, precise.toggle);

/** The ground, for the tools that work on it. */
const bedNow = (): Bed => ({ soil: state.soil, layers: state.layers, scatter: state.scatter, lines: state.lines, furrows: state.furrows, trails: state.trails });
const onGround = {
  canvas,
  view: soilView,
  pick,
  bed: bedNow,
  byHand: tryouts.on("hands"),
  stones: () => rocksIn(state),
  allows: (soil: Bed["soil"]) => itemsView.allows(soil),
  change({ soil, layers, scatter, lines, furrows, trails }: Bed) {
    if (soil !== state.soil) {
      soilView.update(soil);
      air.update(soil);
      tellGround(soil, itemsView.water);
    }
    Object.assign(state, { soil, layers, scatter, lines, furrows, trails });
    soilView.lay(layers, lines, furrows);
  },
  moved: sounds.soil,
  finish: (before: Bed, what: string) => record(groundChange(before, bedNow()), what),
};
const soilTool = createSoilTool({ ...onGround, camera: orbit.camera, treads: tryouts.on("path"), age: () => state.age });
/** Room for the row of buttons on top of the bar, which shows when there is more than one way to work on the ground. */
const KINDS_HIGH = tryouts.on("layers") || tryouts.on("dew") ? 36 : 0;
/** The bench is as high as what lies on it, so it makes room by itself. */
const benched = tryouts.on("bench");
/** How far the jar is moved up to make room for the tools. */
let lifted = 0;
const raise = (pixels: number) => {
  lifted = pixels;
  orbit.raise(pixels);
  lift(pixels);
};
const makeRoom = (pixels: number) => void (benched || raise(pixels));
if (!benched) lift(0);
const groundBar = createGroundBar(soilTool, (pixels) => makeRoom(pixels > 0 ? pixels + KINDS_HIGH : pixels));
const layerTool = tryouts.on("layers") ? createLayerTool(onGround) : undefined;

const help = createHelp(!tryouts.on("together"));
/** An aquarium is nothing without water, so there the level can always be set. */
const hasWater = tryouts.on("water") || vessel.water !== undefined;

/** Tells whoever has something on the glass how much of it is hidden behind the ground and the water. */
function tellGround(soil: Bed["soil"], level: number | undefined) {
  for (const extra of found) extra.ground?.(soil, level);
}

/** Shows the water where it stands now. With the experiment off, a level the player set in a jar is kept and not used. */
function showWater() {
  const level = standingWater(state.soil, hasWater ? state.water : null, waterOf(landscapeOf(state.landscape)));
  if (level !== itemsView.water) ripple.stop();
  itemsView.water = level;
  air.setLevel(level);
  soilView.setWater(level);
  setItemsWater(level);
  tellGround(state.soil, level);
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
  free: () => !photoMode.open && !ground.inHand() && !arrange.carrying,
});
createKeptViews(orbit, state);

const itemBar = createItemBar({
  carrying: () => arrange.carrying,
  take: (...given) => {
    ground.mist(false);
    return arrange.take(...given);
  },
  letGo: () => ground.shape(false),
  drop: arrange.drop,
  fetch: ({ models }) => loadModels(models),
  benched,
});

// What lives in the jar beside what the player placed. Each of these can be taken out by itself.

/** What the player did to this jar of late that brings somebody. */
const lately = createLately(state.seed);

/** Whatever lies over the jar. Each is added below, once all of them are there. */
const covers = createCovers();

/** Whether this is the whole game, or the one with its experiments off. */
const whole = tryouts.whole || tryouts.on("together");

/** Experiments that need no line of their own here. */
const found = makeExtras(tryouts, {
  canvas,
  renderer,
  scene,
  camera: orbit.camera,
  state,
  items: itemsView,
  sounds,
  whole,
  lately,
  pick,
  look: () => look.now,
  hour: () => day?.hour() ?? hourOf(new Date()),
  covers,
  dragging: () => arrange.dragging || ground.dragging,
  atWork: () => arrange.carrying !== undefined || arrange.selected !== undefined || arrange.dragging || ground.inHand(),
  relight: () => look.showLight(),
  atDusk: () => residents?.atDusk() ?? state,
  putDown,
  dress: showLandscape,
  changed: () => autosave.changed(),
});
const mister = found.find((extra) => extra.mister)?.mister;
/** A film shows other hours and seasons as well. */
const films = tryouts.on("film");
/** The way back from a tree leads to the shelf, at the hour that was chosen before. */
const fromTree = window.location.hash.startsWith("#shelf");
const hourBefore = fromTree ? hourBrought(window.location.hash) : undefined;
if (fromTree) window.history.replaceState(null, "", window.location.pathname + window.location.search);
const day = tryouts.on("day") || films ? createDay(state, itemsView, scene, tryouts.on("day"), () => look.showLight(), hourBefore) : undefined;
const seasons = tryouts.on("seasons") || films
  ? createSeasons(state, itemsView, scene, tryouts.on("seasons"), () => calm.matches, () => look.show())
  : undefined;
const moments = createMomentSounds(sounds);
const placeSounds = tryouts.on("sounds") ? createPlaceSounds(sounds, state, itemsView, () => day?.hour()) : undefined;
const fish = hasWater ? createFishInJar(state, itemsView, scene) : undefined;

/** From 0 to 1, while a gift is being opened. */
let warmth = 0;
let comeBack: ReturnType<typeof createComeBack> | undefined;

const look = createLook({
  canvas,
  state,
  stage,
  soil: soilView,
  air,
  lamps,
  sounds,
  bend: seasons?.bend,
  light: day && ((look) => {
    const now = day.light(look);
    // A place that is dark at any hour was made to look right as it is.
    if (!now || now.look === look || filming?.on || comeBack?.on) return now;
    return found.reduce((light, extra) => extra.shine?.(light) ?? light, now);
  }),
  warmth: () => warmth,
  heard: placeSounds?.hear ?? ((look) => sounds.setPlace(look.sounds)),
  // A year in a few seconds would be a lot to hear.
  hushed: () => !!filming?.on,
  lit() {
    // The glass stays as it is while a film shows other hours, or the days that were missed go by.
    if (!filming?.on && !comeBack?.on) for (const extra of found) extra.lit?.();
  },
});

let drift = 0;
let scissors: Scissors | undefined;
/** Moves everything that drifts or sways to where it is at this time, in seconds. */
function stir(time: number) {
  air.step(time, look.specks);
  stepRain(time);
  blow(time);
}
const filming: Filming | undefined = films && day && seasons
  ? createFilming({
      state,
      look,
      day,
      seasons,
      fish,
      place: placeSounds,
      audible: () => !sounds.muted,
      aside: sounds.setAside,
      drift: () => drift,
      stir(time) {
        seasons.stir(time);
        stir(time);
      },
    })
  : undefined;
const photoMode = createPhotoMode({
  renderer,
  scene,
  orbit,
  state,
  under,
  opening() {
    ground.shape(false);
    hands?.hide();
    putAway();
  },
  filmed: filming,
  things: () => itemsView.group.children,
  extents: tryouts.on("angles") ? () => extentsNow(itemsView) : undefined,
  light: day && {
    hour: () => day.hour() ?? hourOf(new Date()),
    // Some places are dark at any hour.
    changes: () => atHour(look.now, 0).look !== look.now,
    pose: day.pose,
  },
});

/** Shows the jar as it is by itself, for a picture. */
function putAway() {
  for (const extra of found) extra.putAway?.();
}

/** Raked lines flow around the rocks, wherever they are by now, and the soil is loose around plants that were just put in. */
function rake() {
  soilView.rakeAround(rocksIn(state));
  const planted = arrange.handled?.planting ? arrange.inHand : undefined;
  soilView.turnAround(turnedIn([...state.items.filter(({ id }) => id !== itemsView.attention.held), ...(planted ? [{ ...planted, put: planted.age }] : [])]));
}
// It closes so slowly that nobody has to see it move.
window.setInterval(rake, 60_000);

/** Dresses everything for the jar's landscape. Nothing in the jar is touched. */
function showLandscape() {
  fish?.dress(landscapeOf(state.landscape));
  rake();
  look.show();
  showWater();
  itemBar.offer(offers(state.landscape));
}
showLandscape();

const ground = createGroundTools({
  soil: soilTool,
  soilBar: groundBar,
  layers: layerTool && {
    tool: layerTool,
    bar: createLayerBar(layerTool, makeRoom),
    opening() {
      // From above, there is little of them to see.
      if (orbit.view().polar < 1.25) orbit.travel({ polar: 1.38 });
    },
  },
  mister,
  settle,
  letGo: arrange.letGo,
  changed: refreshBar,
});

/** Changes what is in hand, for whoever has no keys. */
const otherShape = document.querySelector<HTMLButtonElement>("#other-shape")!;
otherShape.addEventListener("click", () => void arrange.nextInHand());

function refreshBar() {
  ground.refresh();
  waterControl?.refresh();
  itemBar.refresh();
  steps.refresh();
  soundButton.setAttribute("aria-pressed", String(!sounds.muted));
  hint.hidden = planting || begun();
  otherShape.hidden = !arrange.hasOthers;
  otherShape.textContent = POSES.test(arrange.carrying?.models[0] ?? "") ? "Another pose" : "Another shape";
  bench?.refresh();
  welcome?.refresh();
}

/** Puts down every tool and whatever is being dragged. */
function putDown() {
  settle();
  ground.shape(false);
  if (scissors) scissors.active = false;
}

/** Whether there is something in the jar, or on its way there. */
function begun(): boolean {
  return state.items.length > 0 || arrange.carrying !== undefined || ground.inHand();
}

/** Ends whatever is being dragged, so that a key pressed meanwhile starts from a finished step. */
function settle() {
  ground.settle();
  waterControl?.settle();
  arrange.settle();
  scissors?.settle();
}

const steps = createSteps(history, settle, (position) => {
  const { landscape } = state;
  history.go(state, position);
  if (state.landscape !== landscape) showLandscape();
  else showWater();
  soilView.update(state.soil);
  soilView.lay(state.layers, state.lines, state.furrows);
  air.update(state.soil);
  arrange.refresh();
});

/** All the jars side by side. */
/** Saves a jar that can't be read exactly as it is kept. */
const saveUnread = ({ text, since }: { text: string; since: number | undefined }) =>
  download(copyName(new Date(since ?? Date.now()), "terrarium-unread-jar"), new Blob([text], { type: "application/json" }));
const SAVED_UNREAD = "Saved, exactly as it is. Send the file to whoever you have the game from, and it can perhaps be mended.";
const shelf = createShelf({
  renderer,
  current: state,
  planting: () => planting,
  shelf: () => jar.shelf(Date.now()),
  missing: () => missingOnShelf(() => window.localStorage, Date.now()),
  saveMissing(one) {
    saveUnread(one);
    return SAVED_UNREAD;
  },
  take: jarMenu.take,
  startNew: jarMenu.choose,
  opening: () => ground.shape(false),
  closed: showLandscape,
  // Whoever comes from tending a tree sees where it stands, whatever is switched on.
  hasTrees: tryouts.on("bonsai") || fromTree,
  hour: tryouts.on("evening") ? () => day?.hour() : undefined,
  chosenHour: () => day?.chosen(),
});
document.querySelector("#see-shelf")!.addEventListener("click", () => {
  document.querySelector<HTMLDetailsElement>(".jar")!.open = false;
  // Without the shelf, the chooser still has a list of all jars.
  if (!shelf.see()) jarMenu.choose();
});

covers.add(shelf, ...found.flatMap(({ cover }) => cover ?? []), photoMode);

const gestures = createGestures({
  canvas,
  orbit,
  interrupt() {
    scissors?.cancel();
    ground.cancel();
    arrange.cancel();
  },
});

/** For who would rather change a planted jar than start with bare ground. It is one step, so one undo takes it out. */
async function startPlanted() {
  const { landscape } = state;
  const picture = pictured(landscape);
  planting = true;
  refreshBar();
  try {
    await picture.load();
  } finally {
    planting = false;
    refreshBar();
  }
  // Meanwhile the player may have begun, or gone somewhere else.
  if (begun() || state.landscape !== landscape) return;
  const ids = plantAsPictured(state, itemsView, picture, tryouts.on("young") ? YOUNG : PICTURED);
  record(together(ids.map(placedChange)), "Planted as in the picture");
  arrange.refresh();
}
document.querySelector("#plant-pictured")!.addEventListener("click", () => void startPlanted());
document.querySelector("#other-landscape")!.addEventListener("click", jarMenu.choose);
if (startsPlanted(state.seed)) void startPlanted();

// Listening on the way down lets a press on the soil or an item keep the camera still.
canvas.addEventListener(
  "pointerdown",
  (event) => {
    // There a drag only turns the jar, or looking for a good view would move what stands in it.
    if (event.button !== 0 || gestures.active || photoMode.open) return;
    const taken = precise.press(event) || scissors?.press(event) || mister?.press(event) || (ground.held ?? arrange).press(event);
    if (!taken) return;
    orbit.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  },
  { capture: true },
);
window.addEventListener("pointermove", (event) => {
  if (gestures.active) return;
  precise.move(event);
  if (scissors?.active) return scissors.move(event);
  if (mister?.active) return mister.move(event);
  (ground.held ?? arrange).move(event);
});
for (const end of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(end, (event) => {
    if (gestures.active) return;
    precise.release(event);
    if (scissors?.active) scissors.release(event);
    mister?.release(event);
    (ground.held ?? arrange).release(event);
    orbit.controls.enabled = true;
  });
}

// Some systems always show scrollbars, and a Mac does once a mouse is plugged in. Then they take room.
const probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "position: absolute; width: 50px; overflow-y: scroll; visibility: hidden" }));
if (probe.offsetWidth > probe.clientWidth) document.documentElement.dataset.bars = "always";
probe.remove();

// Ctrl and a click would otherwise open the browser's menu on a Mac.
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

function toggleSound() {
  sounds.setMuted(!sounds.muted);
  refreshBar();
}
soundButton.addEventListener("click", toggleSound);

createKeys({
  canvas,
  orbit,
  arrange,
  arrangeKey,
  soil: soilTool,
  soilBar: groundBar,
  ground,
  mister,
  covers,
  viewKey: views.key,
  announce,
  undo: steps.by,
  close() {
    if (scissors) scissors.active = false;
    itemBar.close();
    steps.close();
    for (const menu of document.querySelectorAll<HTMLDetailsElement>("details[open]")) {
      const inside = menu.contains(document.activeElement);
      menu.open = false;
      if (inside) menu.querySelector("summary")!.focus();
    }
  },
  settle,
  others: {
    s: () => ground.shape(!soilTool.active),
    b: ground.toggleLayers,
    w: ground.toggleMist,
    m: toggleSound,
    ...(tryouts.on("scissors") && { x: () => void takeScissors() }),
    "?": () => help.showModal(),
  },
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

const broughtTo = keptPerJar("terrarium.nearer");
/** Brings the view closer to a jar that was begun empty, for as long as there is little in it. */
const nearer = tryouts.on("nursery") ? createNearer({
      orbit,
      vessel,
      things: () => state.items.length,
      remembered: { read: () => broughtTo.read(state.seed), keep: (distance) => broughtTo.keep(state.seed, distance) },
    }) : undefined;
orbit.controls.addEventListener("start", () => nearer?.leave());

const time = createTimeControl(
  state,
  () => {
    autosave.changed();
    bench?.refresh();
  },
  () => bench?.refresh(),
);

document.querySelector("#version")!.textContent = `Version ${VERSION}`;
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
    ground.shape(false);
    itemBar.close();
  },
  done: arrange.refresh,
});
if (tryouts.on("grow")) watchLife.show();
if (tryouts.on("copies")) createCopyHint(state, jar.hasBefore);
if (benched) {
  bench = createBench({ state, ground, hasWater: hasWater || mister !== undefined, away, waits: () => comeBack?.on ?? false, raise, planting: () => planting });
  refreshBar();
}

const notice = createNotice(orbit);
comeBack = tryouts.on("return")
  ? createComeBack({
      state,
      items: itemsView,
      orbit,
      notice,
      away,
      calm: () => calm.matches,
      season: () => season(),
      light: day && tryouts.on("day")
        ? (hour) => {
            day.hold(hour);
            look.showLight();
          }
        : undefined,
      folk: () => residents?.news() ?? [],
      heard: tryouts.on("sounds") ? moments : undefined,
      picture() {
        renderer.render(scene, orbit.camera);
        const copy = document.createElement("canvas");
        [copy.width, copy.height] = [canvas.width, canvas.height];
        copy.getContext("2d")!.drawImage(canvas, 0, 0);
        return copy;
      },
    })
  : undefined;

const waits = () => comeBack?.on ?? false;
sayKeptAside((line) => notice.say(line, []));
const lost = arrivalTrouble();
if (lost) notice.say(lost, []);
const unread = findUnread(() => window.localStorage, Date.now());
if (unread) {
  const speak = () =>
    notice.say(wordsAbout(unread, jar.unread !== undefined), [], {
      label: "Save it as a file",
      title: "Exactly as it is kept here, so that it can be mended",
      press() {
        saveUnread(unread);
        unread.dealtWith();
        return SAVED_UNREAD;
      },
      closed: unread.dealtWith,
    });
  // On later visits, it waits for a quiet moment.
  const wait = () => void (notice.busy || waits() ? window.setTimeout(wait, 1000) : speak());
  if (jar.unread) speak();
  else window.setTimeout(wait, 3000);
}
if (!jar.unread && tryouts.on("welcome")) {
  welcome = createWelcome({
    state,
    sawGrowth: comeBack?.on ?? false,
    plant: startPlanted,
    chooseLandscape: jarMenu.choose,
    notice,
    busy: () => planting || arrange.carrying !== undefined || waits(),
  });
}
/** What the player has built decides who and what turns up. */
const invites = tryouts.on("guests");

/** The last light of the day, in which every jar looks its best. */
const GOLDEN_HOUR = 18.4;
/** Whether another jar is being drawn with what all jars share. This one then stands still for a moment. */
let posing = false;
const aside = async <T>(draw: () => Promise<T>): Promise<T> => {
  posing = true;
  try {
    return await draw();
  } finally {
    posing = false;
  }
};
/** Across, in pixels: 108 on a sharp screen. */
const PRINT = 216;
if (tryouts.on("doors")) {
  const { firstDay } = found.find((extra) => extra.firstDay) ?? {};
  layPrint({
    state,
    away,
    // Whoever is just moving the pointer is on the way to something.
    waits: () => waits() || hand.quiet(performance.now()) < 1500 || planting || !prepared || isCovered() || covers.open || arrange.carrying !== undefined || arrange.dragging || ground.inHand(),
    picture: {
      caption: "Take a picture",
      title: "Your jar in the last light of the day",
      picture() {
        const print = Object.assign(document.createElement("canvas"), { width: PRINT, height: PRINT });
        // Nobody sees the other light, because the next picture is drawn before the browser shows this one.
        day?.pose(GOLDEN_HOUR);
        renderer.render(scene, orbit.camera);
        copyJar(canvas, orbit.camera, vessel, print);
        day?.pose(undefined);
        renderer.render(scene, orbit.camera);
        print.style.filter = canvas.style.filter;
        return print;
      },
      press: () => photoMode.openAt(GOLDEN_HOUR),
    },
    firstDay: firstDay && { caption: "Its first day", title: "What this jar remembers", picture: () => aside(firstDay.picture), press: firstDay.open },
  });
}

/** The season for whoever lives in the jar. */
const season = () => seasonFelt(landscapeOf(state.landscape), seasons?.season ?? "summer");

// None of them can swim.
const visitors = (tryouts.on("visitors") || invites) && vessel.water === undefined
  ? createVisitors(state, itemsView, scene, time.skipped, (what) => renderer.compileAsync(what, orbit.camera, scene), season, invites ? { lately: lately.now, dark: () => (isAlwaysNight(look.now) ? 1 : (day?.night() ?? 0)), notice, waits } : undefined)
  : undefined;

const life = tryouts.on("life")
  ? createLife({ state, items: itemsView, scene, notice, waits, hand: comeBack?.take, season, lately: invites ? lately.now : undefined, soon: tryouts.on("soon"), changed: autosave.changed })
  : undefined;

const residents = tryouts.on("residents")
  ? createResidents({ state, items: itemsView, away, hour: () => day?.hour() ?? hourOf(new Date()), fetch: loadModels, look: () => look.now, scene, notice, pick })
  : undefined;

/** The scissors, fetched when they are first wanted. Another time puts them away. */
async function takeScissors() {
  if (!scissors) {
    const { createScissors } = await import("./app/scissors");
    scissors ??= createScissors({
      canvas,
      camera: orbit.camera,
      scene,
      state,
      items: itemsView,
      pick,
      calm: () => calm.matches,
      taken: () => ground.inHand() || arrange.carrying !== undefined || arrange.chosen.length > 0 || covers.top !== undefined,
      clear() {
        ground.shape(false);
        itemBar.close();
        arrange.letGo();
      },
      snipped: sounds.snip,
      record,
      changed: autosave.changed,
    });
  }
  scissors.active = !scissors.active;
}

/** Tools that can be seen at work. */
const hands = tryouts.on("hands")
  ? createHands({ scene, camera: orbit.camera, items: itemsView, state, arrange, soil: soilTool, mister, look: () => look.now, calm: () => calm.matches })
  : undefined;

const gift = arrival?.lay({
  scene,
  orbit,
  vessel,
  calm: () => calm.matches,
  show(line, ids) {
    const mark = (id: number) => (on: boolean) => {
      const item = findItem(state, id);
      soilView.ring(on && item ? { x: item.x, z: item.z, radius: reachOf(item) + 0.05 } : null);
    };
    notice.say(line, ids.map((id) => ({ ...sightOf(itemsView, id), mark: mark(id) })));
    notice.lead();
  },
  heard: moments,
  warm(amount) {
    warmth = amount;
    look.showLight();
  },
  accepted(kept, as) {
    // What was written in another window while this one was still wrapped.
    if (as) Object.assign(state, { pages: as.pages, words: as.words, hands: as.hands, finds: as.finds, livedTo: as.livedTo });
    jarMenu.saved(kept);
    if (kept) autosave.changed();
  },
});
if (gift?.cover) covers.add(gift.cover);
// Whoever was given a jar can send it back, also without the switch.
if (tryouts.on("gift") || state.hands.length > 0) createGiving({ state, putDown, changed: autosave.changed, whole });

const fullSize = tryouts.on("fullsize") ? createFullSize({ scene, items: itemsView, arrange }) : undefined;

const extras: readonly Extra[] = [gift, fullSize, seasons, visitors, life, residents, ...found, day, fish, placeSounds, hands].filter((extra) => extra !== undefined);

if (fromTree) shelf.see(treeInTray()?.id);
// With one jar alone, there is nothing to show yet.
if (justBegun(state.seed) && tryouts.on("doors") && jar.shelf(Date.now()).length > 0) showFirstShelf({ shelf, calm: () => calm.matches });

/** A still jar is drawn this often, in case of something that nobody announced. */
const STILL_MS = 1000;
/** Snow, leaves and plants in the wind move for this long after the player last did something, and then rest. */
const LIVELY_MS = 60_000;
const SETTLE_MS = 6000;
/** Fish beat their tails, and sails turn, too quickly for fewer than 30 pictures a second. */
const QUICK_FRAME_MS = 32;
const hand = createHand(() => ground.inHand() || arrange.carrying !== undefined, performance.now());
/** What was lit up in the last picture. */
let attention = itemsView.attention;
let drawn = -Infinity;
/** Since when a picture has stood in front of the jar, and for how long one did before. */
let heldAt: number | undefined;
let held = 0;
/** When everything that belongs in the first picture was there. Whatever still moves this much later doesn't keep the jar hidden. */
let complete: number | undefined;
const SETTLES_MS = 2500;
/** When the shadows were last worked out. */
let shadowed = -Infinity;
/** Whether the jar may look different from its picture in the corner of the bench. */
let changedLook = true;
/** The picture waits until the player has paused for this long. */
const PORTRAIT_AFTER_MS = 1000;
for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "wheel", "keydown", "click", "resize", "focus"]) {
  window.addEventListener(type, (event) => hand.did(event, performance.now()), { capture: true, passive: true });
}

// The frame around the jar is for who goes from place to place with Tab, and not for a key pressed after a click.
keepFocusTrail();

// All at once, before the first picture asks for them one after the other. The browser then makes them side by side.
// What is still to be put in the jar comes along, because one shader takes longer than all the others.
const later = standIns();
scene.add(later);
/** Programs that are ready this soon were made on an earlier visit. */
const KNOWN_MS = 300;
/** Whether a picture can be drawn without a halt. */
let prepared = false;
let show = () => {};
/** Once the jar can be seen. */
export const shown = new Promise<void>((done) => (show = done));
void (async () => {
  // Somebody is looking at the first question, or at how their jar was last time.
  if (askedHow() || isCovered()) {
    // The page has to answer meanwhile, and what they plant shouldn't halt it either.
    const asked = performance.now();
    await prepare(renderer, scene, orbit.camera);
    // What the browser knows from an earlier visit is as quick to draw all at once.
    const known = !askedHow() && performance.now() - asked < KNOWN_MS;
    if (!known) await drawOnce(renderer, scene, orbit.camera, [...seenIn(scene), ...later.children]);
    shade.update();
    await caughtUp(renderer);
    prepared = true;
    if (!known) return;
    await shown;
    return drawOnce(renderer, scene, orbit.camera, later.children);
  }
  // Nobody can do anything yet, and all at once is the quickest.
  renderer.compile(scene, orbit.camera);
  prepared = true;
  await shown;
  await drawOnce(renderer, scene, orbit.camera, later.children);
})();
/** Stands for the reflection in water, because whatever is drawn into a picture needs shaders of its own. */
const picture = new THREE.WebGLRenderTarget(1, 1);
prepareModelsWith((thing) => Promise.all([null, picture].map((target) => prepare(renderer, thing, orbit.camera, target, scene))));

let last = performance.now();
/**
 * Whether the last frame was wanted at once and had nothing to work out. Only between two of those does the time say how
 * quick the drawing is. Shaping the ground keeps the processor busy, and drawing less sharply would not help it.
 */
let flowing = false;
renderer.setAnimationLoop((now) => {
  // After a long pause, such as a hidden tab, carry on as if no time had passed.
  const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  time.step(Date.now(), seconds);
  if (posing || (covers.top && !covers.top.shows && covers.top !== photoMode)) return;
  if (photoMode.open) return photoMode.step(orbit.step(seconds));
  const watching = watchLife.step(seconds);
  // Behind a picture, everything goes to where it belongs at once.
  const behind = isCovered();
  nearer?.step(seconds, !behind && !calm.matches && !watching && !waits() && !planting && arrange.carrying === undefined && !arrange.dragging && !ground.inHand());
  const turning = watching || orbit.step(behind ? 9 : seconds);
  const shaping = (layerTool?.step(seconds) ?? false) || soilTool.step(seconds);
  // The moment of coming back begins once the jar can be seen, and until then it shows how the jar was left.
  if (behind) heldAt ??= now;
  else if (heldAt !== undefined) [held, heldAt] = [held + now - heldAt, undefined];
  const growing = prepared && (comeBack?.step((heldAt ?? now) - held) ?? false);
  const settling = itemsView.step(state.soil, seconds);
  const moving = settling || growing;
  // It all comes to rest over a few seconds. Time then stands still for it, or it would jump at every slow tick.
  const quiet = hand.quiet(now);
  // Pointing at something lights it up, and that takes one picture.
  const noticed = itemsView.attention !== attention;
  attention = itemsView.attention;
  const acting = hand.acting(now);
  const awake = calm.matches ? 0 : Math.min(Math.max((LIVELY_MS - quiet) / SETTLE_MS, 0), 1);
  drift += seconds * awake;
  const frame: Frame = { now, seconds, drift, awake, quiet, busy: shaping || moving, watching };
  const wanted = extras.map((extra) => extra.step?.(frame) ?? RESTS);

  const snipping = scissors?.step(seconds, turning) ?? false;
  if (snipping) wanted.push(NOW);
  const falling = scatterView.step(state.scatter, itemsView.lying.tops);
  const trodden = soilView.tread(state.trails, state.age);
  carpet.step(state.layers, itemsView.lying.tops, soilView.wornAt, trodden, state.trails.length > 0 ? grassOf(look.now.ground) : undefined);
  lamps.follow(itemsView.group, residents ? { items: itemsView.drawn } : state);
  stir(drift);
  const spreading = ripple.step(seconds);
  const stirred = look.blows && state.items.some(({ model }) => stirs(model));
  const lively = air.lively || seasons?.lively || look.rains || fish?.out || stirred || (look.blows && plantsIn(state).length > 0);
  // Shadows stay as they are while only the camera turns or the wind blows. Whatever else moves may throw one.
  const casting = falling || frame.busy || spreading || acting || noticed || !!fish?.out || !!seasons?.lively || stirred || wanted.some((after) => after < STILL_MS);
  if (lively && awake > 0) wanted.push(fish?.out || stirred ? QUICK_FRAME_MS : look.every);
  if (turning || falling || frame.busy || spreading || acting || noticed) wanted.push(NOW);
  if (!prepared || now - drawn < Math.min(STILL_MS, ...wanted)) return;

  for (const extra of extras) extra.draw?.(frame, (now - drawn) / 1000);
  // The shade under things only changes when one of them does.
  if (moving || (!turning && acting)) shade.update();
  const flows = wanted.includes(NOW) && !frame.busy;
  if (flows && flowing) pace.frame(now - drawn);
  flowing = flows;
  drawn = now;
  handles.follow();
  exactPanel.refresh();
  precise.follow();
  // Once a second they are worked out anyway, for what nobody announced.
  renderer.shadowMap.autoUpdate = casting || now - shadowed >= STILL_MS;
  if (renderer.shadowMap.autoUpdate) shadowed = now;
  renderer.render(scene, orbit.camera);
  renderer.shadowMap.autoUpdate = true;
  // A picture of the jar may stand in front of it, which it has to match before that goes.
  if (isComplete()) complete ??= now;
  if (!behind || (complete !== undefined && ((!turning && !settling) || now - complete > SETTLES_MS))) show();
  if (acting || frame.busy || turning) changedLook = true;
  else if (bench && changedLook && quiet > PORTRAIT_AFTER_MS && !ground.inHand() && !extras.some((extra) => extra.passing?.())) {
    bench.portray(canvas, orbit.camera);
    changedLook = false;
  }
});

/** Keeps how the jar looks as it is left, to show it the next time until the jar itself can be drawn. */
function keepLastLook() {
  if (document.visibilityState !== "hidden" || !tryouts.on("welcome")) return;
  // While the last picture still stands in front of the jar, it is right as long as nothing was done behind it.
  const covered = isCovered();
  if (covered && history.labels.length === 0) return;
  forgetLook();
  // Only the jar itself as the player left it, and nothing of one that is still wrapped.
  if (covered || !prepared || covers.top || planting || arrival || comeBack?.on || filming?.on || arrange.carrying) return;
  // While it visits something, the camera is not where the jar will be seen from the next time.
  const [seen, home] = [orbit.view(), state.view];
  if (Math.abs(seen.distance - home.distance) + Math.abs(seen.azimuth - home.azimuth) + Math.abs(seen.polar - home.polar) > 0.01) return;
  putAway();
  renderer.render(scene, orbit.camera);
  keepLook(canvas, { seed: state.seed, view: home, narrowest: narrowestFor(vessel), lifted });
}
document.addEventListener("visibilitychange", keepLastLook);

if (import.meta.env.DEV) {
  Object.assign(window, { terrarium: { renderer, scene, orbit, state, history } });
}
