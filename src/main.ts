import * as THREE from "three";
import { createAutosave } from "./app/autosave";
import { openJar } from "./app/storage";
import { createPicker } from "./app/pointer";
import { createSoilTool } from "./app/soilTool";
import { createOrbitCamera } from "./render/camera";
import { createGlass, type GlassKind } from "./render/glass";
import { createSoilView } from "./render/soil";
import { createStage } from "./render/stage";
import { History, soilChange } from "./sim/history";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;

const newSeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
const { state, save } = openJar(window.localStorage, Date.now(), newSeed);
save(state);
const autosave = createAutosave(() => save(state));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = createStage(renderer);
const soilView = createSoilView(state.soil);
scene.add(soilView.mesh);

// Press G to switch between the two kinds of glass, or open with ?glass=real.
const glass = { real: createGlass("real"), fake: createGlass("fake") };
function showGlass(kind: GlassKind) {
  glass.real.visible = kind === "real";
  glass.fake.visible = kind === "fake";
}
showGlass(
  new URLSearchParams(location.search).get("glass") === "real" ? "real" : "fake",
);
scene.add(glass.real, glass.fake);
window.addEventListener("keydown", (event) => {
  if (event.key === "g") showGlass(glass.real.visible ? "fake" : "real");
});

const orbit = createOrbitCamera(canvas, state.view);
orbit.controls.addEventListener("change", () => {
  state.view = orbit.view();
  autosave.changed();
});

const history = new History();
const shapeButton = document.querySelector<HTMLButtonElement>("#shape")!;
const undoButton = document.querySelector<HTMLButtonElement>("#undo")!;

/** Call after any change to the jar, so that the screen and the save follow. */
function changed() {
  soilView.update(state.soil);
  undoButton.disabled = !history.canUndo;
  autosave.changed();
}

const soilTool = createSoilTool({
  canvas,
  camera: orbit.camera,
  view: soilView,
  pick: createPicker(canvas, orbit.camera),
  soil: () => state.soil,
  change(soil) {
    state.soil = soil;
    changed();
  },
  finish(before) {
    history.record(soilChange(before, state.soil));
    changed();
  },
});

function shapeSoil(on: boolean) {
  soilTool.active = on;
  shapeButton.setAttribute("aria-pressed", String(on));
}

// Listening on the way down lets a press on the soil keep the camera still.
canvas.addEventListener(
  "pointerdown",
  (event) => {
    if (event.button !== 0 || !soilTool.press(event)) return;
    orbit.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  },
  { capture: true },
);
canvas.addEventListener("pointermove", (event) => soilTool.move(event));
for (const end of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(end, (event) => {
    soilTool.release(event);
    orbit.controls.enabled = true;
  });
}

function undo() {
  history.undo(state);
  changed();
}
shapeButton.addEventListener("click", () => shapeSoil(!soilTool.active));
undoButton.addEventListener("click", undo);
window.addEventListener("keydown", (event) => {
  const command = event.metaKey || event.ctrlKey;
  if (command && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) {
      history.redo(state);
      changed();
    } else undo();
  } else if (event.key === "s" && !command) shapeSoil(!soilTool.active);
  else if (event.key === "Escape") shapeSoil(false);
});
changed();

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  orbit.camera.aspect = window.innerWidth / window.innerHeight;
  orbit.camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

renderer.setAnimationLoop(() => {
  orbit.controls.update();
  renderer.render(scene, orbit.camera);
});

if (import.meta.env.DEV) {
  Object.assign(window, { terrarium: { renderer, scene, orbit, showGlass, state } });
}
