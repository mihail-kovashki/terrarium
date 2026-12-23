import * as THREE from "three";
import { createAutosave } from "./app/autosave";
import { openJar } from "./app/storage";
import { createOrbitCamera } from "./render/camera";
import { createGlass } from "./render/glass";
import { createStage } from "./render/stage";

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;

const newSeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
const { state, save } = openJar(window.localStorage, Date.now(), newSeed);
save(state);
const autosave = createAutosave(() => save(state));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = createStage(renderer);
scene.add(createGlass());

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
  Object.assign(window, { terrarium: { renderer, scene, orbit } });
}
