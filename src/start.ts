import { loadModel } from "./render/shape";

// Trying out rocks from Blender: ?rock=river, craggy or layered. The models have
// to be there before the first item is drawn.
const trial = new URLSearchParams(location.search).get("rock");
if (trial && /^[a-z]+$/.test(trial)) {
  void loadModel("rock", `models/rock-${trial}.glb`).then(() => import("./main"));
} else void import("./main");
