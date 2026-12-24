/**
 * The experiment `bonsai`: one tree in an open tray that can be cut, clipped
 * and wired, and grows on. It has a page and a save of its own, so that no jar is
 * touched by it. docs/BONSAI.md says what it is for.
 */
import * as THREE from "three";
import { keep, readKept } from "../app/kept";
import { askCalm } from "../render/calm";
import { createOrbitCamera } from "../render/camera";
import { addCut, newBonsai, readBonsai, rounded, takeBack, writeBonsai } from "../sim/bonsai/keep";
import { TRAY } from "../sim/bonsai/tray";
import { forwardAt, type Deed, type Limb } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
import { smooth } from "../sim/math";
import { createTrayScene } from "./scene";
import { createTreeView, type Spot } from "./treeView";

const KEY = "terrarium.bonsai";
/** What grew while the player was away is shown in this many seconds, and a whole life in these. */
const CATCH_UP_S = 3.5;
const LIFE_S = 14;
/** Growing slower than this is not worth drawing again. */
const REDRAW_MS = 10 * 60 * 1000;
/** Clipping leaves this much of a twig, which is enough for it to sprout again. */
const SNIP = 0.6;

const WORDS = {
  cut: "Click a branch to cut it there. Drag beside it to look around",
  clip: "Stroke over the leaves to shorten the twigs",
  wire: "Take hold of a branch and bend it. The wire comes off by itself",
} as const;
type Tool = keyof typeof WORDS;

const element = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const canvas = element<HTMLCanvasElement>("scene");
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
let bonsai = readBonsai(readKept(KEY) ?? "") ?? newBonsai(randomSeed(), Date.now());
let undone: Deed[][] = [];
const save = () => keep(KEY, writeBonsai(bonsai));

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
canvas.addEventListener("webglcontextrestored", () => window.location.reload());
const { scene, foot, shade } = createTrayScene(renderer);
const orbit = createOrbitCamera(canvas, TRAY.view, TRAY);
let tree = createTreeView(bonsai.seed, foot);
scene.add(tree.group);
const calm = askCalm();

/** From one age to another, over some seconds. */
let play: { from: number; to: number; seconds: number; lasts: number } | undefined;
let shown = bonsai.age;
let dirty = true;
let drawAgain = true;

const playTo = (from: number, lasts: number) => {
  if (calm.matches) shown = bonsai.age;
  else play = { from, to: bonsai.age, seconds: 0, lasts };
  dirty = true;
};
/** Lets the tree grow up to the present. A clock that was set back adds nothing. */
const catchUp = () => {
  const now = Date.now();
  bonsai = { ...bonsai, age: bonsai.age + Math.max(now - bonsai.lastSeen, 0), lastSeen: now };
};
{
  const before = bonsai.age;
  catchUp();
  save();
  if (bonsai.age - before > DAY_MS / 24) playTo(before, CATCH_UP_S);
}

let tool: Tool = "cut";
const words = element("words");
const refresh = () => {
  for (const name of Object.keys(WORDS)) element(name).setAttribute("aria-pressed", String(name === tool));
  element<HTMLButtonElement>("undo").disabled = bonsai.deeds.length === 0;
  element<HTMLButtonElement>("redo").disabled = undone.length === 0;
};
const say = (text: string) => void (words.textContent = text);
const choose = (name: Tool) => {
  tool = name;
  say(WORDS[name]);
  tree.mark(undefined);
  refresh();
  drawAgain = true;
};

const setDeeds = (deeds: readonly Deed[]) => {
  bonsai = { ...bonsai, deeds };
  dirty = true;
  save();
  refresh();
};

// Working on the tree

const pick = (event: PointerEvent, only?: (limb: Limb) => boolean) =>
  tree.pick(event.clientX, event.clientY, orbit.camera, window.innerWidth, window.innerHeight, only);

const cutAt = (spot: Spot, at: number) => {
  const limb = tree.limbs[spot.limb]!;
  tree.drop(spot, foot.y);
  undone = [];
  setDeeds(addCut(bonsai.deeds, { do: "cut", at, limb: limb.name, from: rounded(spot.from) }, limb.regrows));
  // The next pick has to know that it is gone.
  tree.show(bonsai.deeds, at);
  dirty = false;
};

const isTwig = ({ order, length }: Limb) => order >= 2 && length > 0.03;
/** Everything done in one stroke has the same time, and is one step for Undo. */
const clip = (event: PointerEvent, at: number) => {
  const spot = pick(event, isTwig);
  if (!spot) return;
  const limb = tree.limbs[spot.limb]!;
  // A shoot that grew where this stroke already cut does not exist yet, but what is left of the twig does.
  if (limb.cutAt === at || (limb.again && limb.again.at > at)) return;
  cutAt({ limb: spot.limb, from: limb.length * SNIP }, at);
};

type Hold =
  | { how: "maybe"; x: number; y: number; spot: Spot }
  | { how: "clip"; at: number }
  | { how: "wire"; x: number; y: number; name: string; side: number; before: readonly Deed[]; at: number };
let hold: Hold | undefined;

/** Which way a branch goes on the screen when it turns around the trunk: 1 for right, -1 for left. */
const sideOnScreen = (spot: Spot) => {
  const [x, , z] = forwardAt(tree.limbs[spot.limb]!, 0);
  const right = new THREE.Vector3().setFromMatrixColumn(orbit.camera.matrixWorld, 0);
  return -z * right.x + x * right.z >= 0 ? 1 : -1;
};
const canBend = ({ order, length }: Limb) => order <= 2 && length > 0.08;

const stopPlaying = () => {
  if (!play) return;
  play = undefined;
  dirty = true;
  shown = bonsai.age;
};

canvas.addEventListener(
  "pointerdown",
  (event) => {
    if (event.button !== 0 || hold) return;
    if (play) stopPlaying();
    catchUp();
    if (dirty) redraw();
    const at = Math.round(bonsai.age);
    bonsai = { ...bonsai, age: at };
    if (tool === "cut") {
      const spot = pick(event);
      // Until the pointer has moved, it may be a click or a turn of the tray.
      if (spot) hold = { how: "maybe", x: event.clientX, y: event.clientY, spot };
      return;
    }
    const spot = pick(event, tool === "clip" ? isTwig : canBend);
    if (!spot) return;
    if (tool === "clip") {
      hold = { how: "clip", at };
      clip(event, at);
    } else {
      hold = { how: "wire", x: event.clientX, y: event.clientY, name: tree.limbs[spot.limb]!.name, side: sideOnScreen(spot), before: bonsai.deeds, at };
    }
    orbit.controls.enabled = false;
    canvas.setPointerCapture(event.pointerId);
  },
  { capture: true },
);
window.addEventListener("pointermove", (event) => {
  drawAgain = true;
  if (!hold) {
    if (play || event.target !== canvas || event.buttons) return tree.mark(undefined);
    const spot = pick(event, tool === "cut" ? undefined : tool === "clip" ? isTwig : canBend);
    canvas.classList.toggle("cutting", !!spot);
    return tree.mark(spot && (tool === "wire" ? { ...spot, from: 0 } : spot));
  }
  if (hold.how === "maybe") {
    if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 6) hold = undefined;
    return;
  }
  if (hold.how === "clip") return clip(event, hold.at);
  const turn = rounded((event.clientX - hold.x) * 0.006 * hold.side);
  const rise = rounded((hold.y - event.clientY) * 0.006);
  undone = [];
  setDeeds([...hold.before, { do: "wire", at: hold.at, limb: hold.name, turn, rise }]);
});
for (const end of ["pointerup", "pointercancel"] as const) {
  window.addEventListener(end, () => {
    if (hold?.how === "maybe" && end === "pointerup") {
      cutAt(hold.spot, Math.round(bonsai.age));
      say("New shoots come from a cut within a day or two");
    }
    hold = undefined;
    orbit.controls.enabled = true;
    drawAgain = true;
  });
}

// Buttons and keys

const undo = () => {
  if (hold) return;
  const { left, taken } = takeBack(bonsai.deeds);
  if (taken.length === 0) return;
  undone.push(taken);
  setDeeds(left);
};
const redo = () => {
  const again = hold ? undefined : undone.pop();
  if (again) setDeeds([...bonsai.deeds, ...again]);
};
const pass = (days: number) => {
  stopPlaying();
  const before = bonsai.age;
  bonsai = { ...bonsai, age: before + days * DAY_MS };
  save();
  playTo(before, days > 1 ? 3 : 1.6);
};
element("cut").addEventListener("click", () => choose("cut"));
element("clip").addEventListener("click", () => choose("clip"));
element("wire").addEventListener("click", () => choose("wire"));
element("undo").addEventListener("click", undo);
element("redo").addEventListener("click", redo);
element("day").addEventListener("click", () => pass(1));
element("week").addEventListener("click", () => pass(7));
element("life").addEventListener("click", () => playTo(DAY_MS, LIFE_S));
element("again").addEventListener("click", () => {
  if (bonsai.deeds.length > 0 && !window.confirm("Start with another tree? This one is not kept.")) return;
  play = undefined;
  bonsai = newBonsai(randomSeed(), Date.now());
  undone = [];
  shown = bonsai.age;
  scene.remove(tree.group);
  tree = createTreeView(bonsai.seed, foot);
  scene.add(tree.group);
  setDeeds([]);
});
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (event.metaKey || event.ctrlKey) {
    if (key !== "z") return;
    event.preventDefault();
    return event.shiftKey ? redo() : undo();
  }
  const chosen = ({ c: "cut", v: "clip", b: "wire" } as const)[key];
  if (chosen) choose(chosen);
});
document.addEventListener("visibilitychange", () => {
  catchUp();
  save();
});

// Drawing

const resize = () => {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  orbit.fit(window.innerWidth / window.innerHeight);
  drawAgain = true;
};
window.addEventListener("resize", resize);
resize();
choose("cut");

function redraw() {
  if (!play) shown = bonsai.age;
  tree.show(bonsai.deeds, shown);
  dirty = false;
  shade.update();
  drawAgain = true;
}

let last = performance.now();
renderer.setAnimationLoop((time) => {
  const seconds = Math.min((time - last) / 1000, 0.1);
  last = time;
  if (play) {
    play.seconds += seconds;
    const part = Math.min(play.seconds / play.lasts, 1);
    shown = play.from + (play.to - play.from) * smooth(part);
    if (part === 1) play = undefined;
    dirty = true;
  } else if (!hold) {
    catchUp();
    if (bonsai.age - shown > REDRAW_MS) dirty = true;
  }
  if (dirty) redraw();
  if (tree.step(seconds)) drawAgain = true;
  if (orbit.step(seconds)) drawAgain = true;
  if (!drawAgain) return;
  drawAgain = false;
  renderer.render(scene, orbit.camera);
  document.body.dataset.ready = String(renderer.info.render.triangles);
});

if (import.meta.env.DEV) Object.assign(window, { bonsai: { tree: () => tree, orbit, state: () => bonsai } });
