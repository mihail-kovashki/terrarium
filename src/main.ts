import * as THREE from "three";
import { createAutosave } from "./app/autosave";
import { openJar } from "./app/storage";
import { createOrbitCamera } from "./render/camera";
import { createGlass, type GlassKind } from "./render/glass";
import { createStage } from "./render/stage";
import { createStandIns } from "./render/standins";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;

const newSeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
const { state, save } = openJar(window.localStorage, Date.now(), newSeed);
save(state);
const autosave = createAutosave(() => save(state));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = createStage(renderer);
scene.add(createStandIns());

// Press G to switch between the two kinds of glass, or open with ?glass=real.
const glass = { real: createGlass("real"), fake: createGlass("fake") };
function showGlass(kind: GlassKind) {
  glass.real.visible = kind === "real";
  glass.fake.visible = kind === "fake";
  // Real glass bends the soil outwards until it seems to touch the outside of
  // the jar. The fake gets there by drawing the soil a little wider.
  scene.getObjectByName("soil")!.scale.setScalar(kind === "fake" ? 1.035 : 1).setY(1);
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
  Object.assign(window, { terrarium: { renderer, scene, orbit, showGlass } });
}
