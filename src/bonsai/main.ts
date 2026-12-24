/**
 * The experiment `bonsai`: one tree in an open tray that can be cut, clipped
 * and wired, and grows on. It has a page and a save of its own, so that no jar is
 * touched by it. docs/BONSAI.md says what it is for.
 */
import * as THREE from "three";
import { keep, readKept } from "../app/kept";
import { askCalm } from "../render/calm";
import { createOrbitCamera } from "../render/camera";
import { newBonsai, readBonsai, takeBack, writeBonsai } from "../sim/bonsai/keep";
import { TRAY } from "../sim/bonsai/tray";
import type { Deed } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
import { smooth } from "../sim/math";
import { createTrayScene } from "./scene";
import { createTreeView } from "./treeView";
import { answersBetween, answerWords } from "./words";
import { createWork, type Tool } from "./work";

const KEY = "terrarium.bonsai";
/** What grew while the player was away is shown in this many seconds, and a whole life in these. */
const CATCH_UP_S = 3.5;
const LIFE_S = 14;
/** Growing slower than this is not worth drawing again. */
const REDRAW_MS = 10 * 60 * 1000;
/** The camera comes no closer than this, because leaves are only flat pieces. */
const CLOSEST = 1.7;
/** Growing takes at most this part of the time while it plays, so that looking around stays smooth. */
const GROWING_TAKES = 0.45;
/** New shoots at old cuts are lit for this long, in seconds. */
const GLOWS = 3.2;

const finger = window.matchMedia("(pointer: coarse)").matches;
const WORDS: Record<Tool, string> = finger
  ? {
      cut: "Hold a branch, slide to the right place, and lift to cut",
      clip: "Stroke over the leaves to shorten the twigs",
      wire: "Hold a branch until it is yours, then bend it slowly",
    }
  : {
      cut: "Click a branch to cut it there. Drag beside it to look around",
      clip: "Stroke over the leaves to shorten the twigs",
      wire: "Take hold of a branch and bend it slowly. The wire comes off by itself",
    };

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
orbit.controls.minDistance = CLOSEST;
let tree = createTreeView(bonsai.seed, foot);
scene.add(tree.group);
const calm = askCalm();

/** From one age to another, over some seconds. */
let play: { from: number; to: number; seconds: number; lasts: number; answers: boolean } | undefined;
/** The shoots that came since the player last looked, and how long they have been lit. */
let answers: { which: ReadonlySet<number>; seconds: number } | undefined;
let shown = bonsai.age;
let dirty = true;
let drawAgain = true;

/** Plays how it grew. If time has really passed, what came from the cuts is shown at the end. */
const playTo = (from: number, lasts: number, passes = true) => {
  answers = undefined;
  play = { from, to: bonsai.age, seconds: 0, lasts: calm.matches ? 0 : lasts, answers: passes };
  dirty = true;
};
const showAnswers = (from: number, to: number) => {
  const which = answersBetween(tree.limbs, from, to);
  if (which.size === 0) return;
  answers = { which, seconds: 0 };
  say(answerWords(which.size));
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

const words = element("words");
const refresh = () => {
  for (const name of Object.keys(WORDS)) element(name).setAttribute("aria-pressed", String(name === work.tool));
  element<HTMLButtonElement>("undo").disabled = bonsai.deeds.length === 0;
  element<HTMLButtonElement>("redo").disabled = undone.length === 0;
};
const say = (text: string) => void (words.textContent = text);
const choose = (name: Tool) => {
  work.choose(name);
  say(WORDS[name]);
  refresh();
  drawAgain = true;
};

const setDeeds = (deeds: readonly Deed[]) => {
  bonsai = { ...bonsai, deeds };
  dirty = true;
  save();
  refresh();
};

const stopPlaying = () => {
  answers = undefined;
  if (!play) return;
  play = undefined;
  dirty = true;
  shown = bonsai.age;
};

const AFTER: Partial<Record<Tool, string>> = { cut: "New shoots come from a cut within a day or two" };
const work = createWork({
  canvas,
  orbit,
  tree: () => tree,
  seed: () => bonsai.seed,
  begin() {
    stopPlaying();
    catchUp();
    bonsai = { ...bonsai, age: Math.round(bonsai.age) };
    if (dirty) redraw();
    return bonsai.age;
  },
  deeds: () => bonsai.deeds,
  done(deeds, what) {
    undone = [];
    setDeeds(deeds);
    redraw();
    if (AFTER[what]) say(AFTER[what]);
  },
  redraw,
  say: (text) => say(text ?? WORDS[work.tool]),
  calm: () => calm.matches,
});
scene.add(...work.shows);

// Buttons and keys

const undo = () => {
  work.finish();
  if (work.busy) return;
  const { left, taken } = takeBack(bonsai.deeds);
  if (taken.length === 0) return;
  undone.push(taken);
  setDeeds(left);
};
const redo = () => {
  work.finish();
  const again = work.busy ? undefined : undone.pop();
  if (again) setDeeds([...bonsai.deeds, ...again]);
};
const pass = (days: number) => {
  work.finish();
  work.cancel();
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
element("life").addEventListener("click", () => playTo(DAY_MS, LIFE_S, false));
element("again").addEventListener("click", () => {
  if (bonsai.deeds.length > 0 && !window.confirm("Start with another tree? This one is not kept.")) return;
  work.finish();
  play = answers = undefined;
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
  if (key === "escape") return work.cancel();
  const chosen = ({ c: "cut", v: "clip", b: "wire" } as const)[key];
  if (chosen) choose(chosen);
});
document.addEventListener("visibilitychange", () => {
  work.finish();
  if (!work.busy) catchUp();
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
  const { bends } = work;
  if (bends && !dirty) tree.showBent(work.underWay!, bends, shown);
  else {
    tree.show(work.underWay ?? bonsai.deeds, shown);
    work.forget();
  }
  dirty = false;
  // What lies under a branch darkens a moment later, when the hand rests.
  if (!bends) shade.update();
  drawAgain = true;
}

let last = performance.now();
/** Until when growing gives way to everything else. */
let rests = 0;
renderer.setAnimationLoop((time) => {
  const seconds = Math.min((time - last) / 1000, 0.1);
  last = time;
  let over: typeof play;
  if (play) {
    play.seconds += seconds;
    const part = play.lasts > 0 ? Math.min(play.seconds / play.lasts, 1) : 1;
    shown = play.from + (play.to - play.from) * smooth(part);
    if (part === 1) [over, play] = [play, undefined];
    if (time >= rests || over) dirty = true;
  } else if (!work.busy) {
    catchUp();
    if (bonsai.age - shown > REDRAW_MS) dirty = true;
  }
  if (dirty) {
    const began = performance.now();
    redraw();
    const took = performance.now() - began;
    if (play) rests = time + took / GROWING_TAKES;
  }
  if (over?.answers) showAnswers(over.from, over.to);
  if (answers) {
    answers.seconds += seconds;
    const part = Math.min(answers.seconds / GLOWS, 1);
    tree.glow(answers.which, Math.sin(Math.PI * part) * 0.8);
    if (part === 1) answers = undefined;
    drawAgain = true;
  }
  if (work.step(seconds)) drawAgain = true;
  if (tree.step(seconds)) drawAgain = true;
  if (orbit.step(seconds)) drawAgain = true;
  if (!drawAgain) return;
  drawAgain = false;
  renderer.render(scene, orbit.camera);
  document.body.dataset.ready = String(renderer.info.render.triangles);
});

if (import.meta.env.DEV) Object.assign(window, { bonsai: { tree: () => tree, orbit, state: () => bonsai, work, playing: () => play !== undefined } });
