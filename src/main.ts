import * as THREE from "three";
import { createArrangeTool } from "./app/arrangeTool";
import { createAutosave } from "./app/autosave";
import { createHandles } from "./app/handles";
import { createJarMenu } from "./app/jarMenu";
import { followOtherTabs } from "./app/otherTabs";
import { createPicker } from "./app/pointer";
import { createSoilTool } from "./app/soilTool";
import { openJar } from "./app/storage";
import { createTimeControl } from "./app/timeControl";
import { createOrbitCamera } from "./render/camera";
import { createGlass } from "./render/glass";
import { ItemsView } from "./render/items";
import { createSoilView } from "./render/soil";
import { createStage } from "./render/stage";
import { History, soilChange, type Change } from "./sim/history";
import { findItem, reachOf, type ItemKind } from "./sim/items";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;

const newSeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
const jar = openJar(() => window.localStorage, Date.now(), newSeed);
const { state } = jar;
const autosave = createAutosave(() => jarMenu.saved(jar.save(state)));
const jarMenu = createJarMenu(jar, autosave.stop);
jarMenu.saved(jar.save(state));
followOtherTabs(autosave.stop);
const history = new History();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = createStage(renderer);
const soilView = createSoilView(state.soil);
const itemsView = new ItemsView(state);
scene.add(soilView.mesh, itemsView.group, createGlass());

const orbit = createOrbitCamera(canvas, state.view);
orbit.controls.addEventListener("change", () => {
  state.view = orbit.view();
  autosave.changed();
});

// Tools

const shapeButton = document.querySelector<HTMLButtonElement>("#shape")!;
const undoButton = document.querySelector<HTMLButtonElement>("#undo")!;
const hint = document.querySelector<HTMLElement>("#hint")!;
const kindButtons = [...document.querySelectorAll<HTMLButtonElement>("[data-kind]")];
const pick = createPicker(canvas, orbit.camera);

function record(change: Change) {
  history.record(change);
  refreshBar();
  autosave.changed();
}

const arrange = createArrangeTool({
  canvas,
  state,
  view: itemsView,
  pick,
  record,
  change() {
    const chosen = findItem(state, arrange.selected ?? -1);
    soilView.ring(chosen ? { x: chosen.x, z: chosen.z, radius: reachOf(chosen) + 0.05 } : null);
    refreshBar();
    autosave.changed();
  },
});
const handles = createHandles(arrange, itemsView, state, record);

const soilTool = createSoilTool({
  canvas,
  camera: orbit.camera,
  view: soilView,
  pick,
  soil: () => state.soil,
  change(soil) {
    state.soil = soil;
    soilView.update(soil);
  },
  finish: (before) => record(soilChange(before, state.soil)),
});

function refreshBar() {
  shapeButton.setAttribute("aria-pressed", String(soilTool.active));
  for (const button of kindButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.kind === arrange.carrying));
  }
  undoButton.disabled = !history.canUndo;
  hint.hidden = state.items.length > 0 || arrange.carrying !== undefined;
}

/** Ends whatever is being dragged, so that a key pressed meanwhile starts from a finished step. */
function settle() {
  soilTool.settle();
  arrange.settle();
  handles.settle();
}

function shapeSoil(on: boolean) {
  settle();
  soilTool.active = on;
  arrange.letGo();
}

function stepHistory(direction: "undo" | "redo") {
  settle();
  history[direction](state);
  soilView.update(state.soil);
  arrange.refresh();
}

// Listening on the way down lets a press on the soil or an item keep the camera still.
canvas.addEventListener(
  "pointerdown",
  (event) => {
    if (event.button !== 0) return;
    const taken = soilTool.active ? soilTool.press(event) : arrange.press(event);
    if (!taken) return;
    orbit.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  },
  { capture: true },
);
window.addEventListener("pointermove", (event) => {
  if (soilTool.active) soilTool.move(event);
  else arrange.move(event);
});
for (const end of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(end, (event) => {
    if (soilTool.active) soilTool.release(event);
    else arrange.release(event);
    orbit.controls.enabled = true;
  });
}

// Ctrl and a click would otherwise open the browser's menu on a Mac.
canvas.addEventListener("contextmenu", (event) => event.preventDefault());

for (const button of kindButtons) {
  const kind = button.dataset.kind as ItemKind;
  let wasCarrying = false;
  button.addEventListener("pointerdown", (event) => {
    // Touch would otherwise keep sending the finger's movement to the button.
    button.releasePointerCapture(event.pointerId);
    wasCarrying = arrange.carrying === kind;
    shapeSoil(false);
    if (!wasCarrying) arrange.take(kind);
  });
  button.addEventListener("click", (event) => {
    // A click made from the keyboard has no pointer to carry the item with.
    if (event.detail === 0) arrange.drop(kind);
  });
}
shapeButton.addEventListener("click", () => shapeSoil(!soilTool.active));
undoButton.addEventListener("click", () => stepHistory("undo"));

window.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() !== "z") return;
    event.preventDefault();
    stepHistory(event.shiftKey ? "redo" : "undo");
  } else if (event.key === "Escape") shapeSoil(false);
  else if (event.key === "s") shapeSoil(!soilTool.active);
  else if (event.key === "Delete" || event.key === "Backspace") {
    settle();
    arrange.remove();
  }
});
refreshBar();

// Drawing

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  orbit.camera.aspect = window.innerWidth / window.innerHeight;
  orbit.camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

const time = createTimeControl(state, () => autosave.changed());

let last = performance.now();
renderer.setAnimationLoop((now) => {
  // After a long pause, such as a hidden tab, carry on as if no time had passed.
  const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.1);
  last = now;
  time.step(Date.now(), seconds);
  orbit.controls.update();
  itemsView.step(state.soil, seconds);
  handles.follow(orbit.camera);
  renderer.render(scene, orbit.camera);
});

if (import.meta.env.DEV) {
  Object.assign(window, { terrarium: { renderer, scene, orbit, state } });
}
