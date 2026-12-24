/**
 * The experiment `bonsai`: one tree in an open tray that can be cut, clipped
 * and wired, and grows on. It has a page and a save of its own, so that no jar is
 * touched by it. docs/BONSAI.md says what it is for.
 */
import * as THREE from "three";
import { hourAlong, hourBrought, hourOf } from "../app/hourControl";
import { keep, readKept } from "../app/kept";
import { isWhole } from "../app/release";
import { toolPicture } from "../app/toolPictures";
import { grownTo, keptTree, putInTray, saveTree, treeInTray } from "../app/trees";
import { isTried } from "../app/tried";
import { askCalm } from "../render/calm";
import { createOrbitCamera } from "../render/camera";
import { askOf, firstBonsai } from "../sim/bonsai/first";
import { hasOwn, newBonsai, takeBack, type Bonsai } from "../sim/bonsai/keep";
import { TREE_KINDS } from "../sim/bonsai/kinds";
import { potOf, repotted, type PotName } from "../sim/bonsai/pots";
import { TRAY } from "../sim/bonsai/tray";
import { beyond, type Deed } from "../sim/bonsai/tree";
import { DAY_MS } from "../sim/growth";
import { smooth } from "../sim/math";
import { needsLightWords } from "../render/stage";
import { createTrayScene } from "./scene";
import { createPictures } from "./pictures";
import { createSeasons, saysOf } from "./season";
import { createPots } from "./pots";
import { createStory } from "./story";
import { createTreeView, type Spot } from "./treeView";
import { newsBetween, type News } from "./news";
import { afterWords, ASKED, askWords, pottedWords, WAKING } from "./words";
import { createWork, type Tool } from "./work";

/** Kept once the player has met the first tree. Whoever began before there was one gets it as their next elm. */
const MET = "terrarium.bonsai.met";
/** What grew while the player was away is shown in this many seconds, and a whole life in these. */
const CATCH_UP_S = 3.5;
const LIFE_S = 14;
/** Growing slower than this is not worth drawing again. */
const REDRAW_MS = 10 * 60 * 1000;
/** The camera comes no closer than this, because leaves are only flat pieces. */
const CLOSEST = 1.7;
/** The wood of a tree that comes reaches at most this far from the middle of the picture to its edge. The rest is for the leaves. */
const FILLS = 0.86;
/** The light follows the clock in steps this far apart, which nobody can see. */
const LIGHT_MS = 10_000;
/** Growing takes at most this part of the time while it plays, so that looking around stays smooth. */
const GROWING_TAKES = 0.45;
/** What came of the player's work is lit for this long, in seconds, and the line about it stays until then. */
const GLOWS = 3.2;
const READS = 9;
/** What the first tree asks for is lit this much. It breathes for some seconds, until it was surely seen. */
const ASKS = { lit: 0.42, breathes: 0.36, every: 3, lasts: 12 };

/** So much of the window the row with the pots takes, in pixels. */
const POTS_HIGH = 250;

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
/** The hour that was chosen in the jar, when it was not the present one. */
const chosenHour = hourBrought(window.location.hash);
/** The shelf says after the # which of the trees it is, or which kind a new one should be. Without a word, it is the one that was tended last. */
const wantedTree = (): { tree: Bonsai; full: boolean } => {
  const now = Date.now();
  const asked = new URLSearchParams(window.location.hash.slice(1));
  // It says so once, or a page that loads again would begin another tree.
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  const last = treeInTray();
  const kind = TREE_KINDS.find((one) => one === asked.get("new"));
  const chosen = kind ? undefined : keptTree(Number(asked.get("tree") ?? NaN));
  if (last && !kind && (!chosen || chosen.id === last.id)) return { tree: last, full: false };
  let tree = chosen;
  if (!tree && (!kind || kind === "elm") && !readKept(MET)) {
    tree = firstBonsai(now, randomSeed());
    keep(MET, "yes");
  }
  tree ??= newBonsai(randomSeed(), now, kind);
  if (putInTray(tree, now) || !last) return { tree, full: false };
  return { tree: last, full: true };
};
const { tree: came, full } = wantedTree();
let bonsai = came;
let undone: Deed[][] = [];
const unsaved = element("unsaved");
/** Says it when the tree is not being kept, and stops once it is again. */
const save = () => {
  const text = saveTree(bonsai) ? "" : "This browser isn't keeping your tree right now. It is only here for as long as this page stays open.";
  if (unsaved.textContent !== text) unsaved.textContent = text;
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
canvas.addEventListener("webglcontextrestored", () => window.location.reload());
const stage = createTrayScene(renderer);
stage.stand(potOf(bonsai.deeds));
const { scene, shade } = stage;
const orbit = createOrbitCamera(canvas, TRAY.view, TRAY);
orbit.controls.minDistance = CLOSEST;
let tree = createTreeView(bonsai, stage);
scene.add(tree.group);
const calm = askCalm();

/** From one age to another, over some seconds. */
let play: { from: number; to: number; seconds: number; lasts: number; answers: boolean } | undefined;
/** What came of their work since the player last looked, and for how long it has been shown. */
let answers: (News & { seconds: number }) | undefined;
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
  const news = newsBetween(bonsai, tree.limbs, from, to);
  if (!news) return;
  answers = { ...news, seconds: 0 };
  say(news.words);
};
/** Lets the tree grow up to the present. */
const catchUp = () => void (bonsai = grownTo(bonsai, Date.now()));
// The player sees what grew since the last time.
const before = bonsai.age;
catchUp();
save();
if (bonsai.age - before > DAY_MS / 24) playTo(before, CATCH_UP_S);

element<HTMLAnchorElement>("back").href = `./${window.location.search}#${new URLSearchParams({ shelf: "", ...hourAlong(chosenHour) })}`;
for (const name of Object.keys(WORDS)) element(name).insertAdjacentHTML("afterbegin", toolPicture(name));
// Players let the tree grow in its own time, but whoever tries things out needs to see more of it.
element("hurry").hidden = !isTried("hurry", window.location.search);

const words = element("words");
const refresh = () => {
  for (const name of Object.keys(WORDS)) element(name).setAttribute("aria-pressed", String(name === work.tool));
  element<HTMLButtonElement>("undo").disabled = !hasOwn(bonsai);
  element<HTMLButtonElement>("redo").disabled = undone.length === 0;
};
const say = (text: string) => void (words.textContent = text);
/** What can be done now, or what the first tree asks for. */
const hint = () => {
  const ask = work.tool === "cut" ? askOf(bonsai) : undefined;
  return ask ? askWords(ask.place, finger) : WORDS[work.tool];
};
const choose = (name: Tool) => {
  work.choose(name);
  say(hint());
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
const seasons = createSeasons(() => calm.matches, (season) => say(saysOf(bonsai.kind)[season]));
/** The light follows the clock when it does in the jars. */
const evening = ["day", "together"].some((name) => isTried(name, window.location.search)) || isWhole(window.location.search);
/** Shows the tree and the tray at the time of the year and of the day that it is for them, or for a picture by day and at another time of the year. */
const turn = (year?: number) => {
  if (year !== undefined) return void stage.turn(year);
  const look = stage.turn(seasons.year, evening ? (chosenHour ?? hourOf(new Date())) : undefined);
  document.body.dataset.tone = needsLightWords(look) ? "dark" : "light";
  tree.year = seasons.year;
};
seasons.follow(bonsai);
turn();
/** What the first tree asks for, as a place on it. */
const wished = (): Spot | undefined => {
  const wish = askOf(bonsai);
  const limb = wish ? tree.limbs.findIndex(({ name }) => name === wish.limb) : -1;
  return wish && limb >= 0 ? { limb, from: wish.from } : undefined;
};
const work = createWork({
  canvas,
  orbit,
  tree: () => tree,
  bonsai: () => bonsai,
  season: () => seasons.season,
  begin() {
    stopPlaying();
    catchUp();
    bonsai = { ...bonsai, age: Math.round(bonsai.age) };
    if (dirty) redraw();
    return bonsai.age;
  },
  done(deeds, what) {
    undone = [];
    const asked = askOf(bonsai);
    setDeeds(deeds);
    redraw();
    if (deeds.at(-1)?.do === "sprout") say(WAKING);
    else if (what === "cut" && asked) say(askOf(bonsai) ? hint() : ASKED);
    else if (AFTER[what]) say(seasons.season ? afterWords(bonsai, seasons.season) : AFTER[what]);
  },
  redraw,
  say: (text) => say(text ?? hint()),
  calm: () => calm.matches,
  // Anywhere on what the first tree asks for means all of it, so that nobody has to aim at their first cut.
  means(spot) {
    const wish = wished();
    return wish && (wish.limb === spot.limb ? spot.from >= wish.from : beyond(tree.limbs, wish.limb, wish.from).has(spot.limb)) ? wish : spot;
  },
  rests: () => story.open || pots.open,
});
scene.add(...work.shows);

/** Puts the tree into the pot that it stands in at this age, or did. */
const standIn = (pot: PotName) => {
  if (pot === stage.pot) return;
  stage.stand(pot);
  scene.remove(tree.group);
  tree.dispose();
  tree = createTreeView(bonsai, stage);
  tree.year = seasons.year;
  scene.add(tree.group);
  work.forget();
};
const pictures = createPictures({ renderer, scene, place: stage, turn, shade, from: () => orbit.view().azimuth, hides: () => [tree.group, ...work.shows] });
const story = createStory(pictures, () => {
  stopPlaying();
  dirty = true;
});
/** What is said about a repotting once the tools are back. */
let potted: string | undefined;
const pots = createPots(pictures, (pot) => {
  catchUp();
  bonsai = { ...bonsai, age: Math.round(bonsai.age) };
  undone = [];
  setDeeds(repotted(bonsai.deeds, pot, bonsai.age));
  potted = pottedWords(bonsai.deeds);
});
/** Makes the picture smaller while the pots are open, so that all of the tree stands above them. */
const makeRoom = () => {
  const { camera } = orbit;
  const [wide, high] = [window.innerWidth, window.innerHeight];
  const by = high / Math.max(high - POTS_HIGH, high / 2);
  if (pots.open) camera.setViewOffset(wide, high, (wide * (1 - by)) / 2, 0, wide * by, high * by);
  else camera.clearViewOffset();
  drawAgain = true;
};
const closePots = () => {
  pots.close();
  makeRoom();
  if (potted) say(potted);
  potted = undefined;
};
/** Everything that is under way ends here, before something else takes the place of the tools. */
const rest = () => {
  work.finish();
  work.cancel();
  stopPlaying();
  catchUp();
};

// Buttons and keys

const undo = () => {
  work.finish();
  if (work.busy) return;
  const { left, taken } = takeBack(bonsai.deeds, bonsai.since);
  if (taken.length === 0) return;
  undone.push(taken);
  setDeeds(left);
  say(hint());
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
element("tell").addEventListener("click", () => {
  rest();
  story.tell(bonsai);
});
element("done").addEventListener("click", () => story.close());
element("pot").addEventListener("click", () => {
  rest();
  pots.show(bonsai);
  makeRoom();
});
element("potted").addEventListener("click", closePots);
element("life").addEventListener("click", () => {
  story.leave();
  playTo(DAY_MS, LIFE_S, false);
});
window.addEventListener("keydown", (event) => {
  if (story.open) return void (event.key === "Escape" && story.close());
  if (pots.open) return void (event.key === "Escape" && closePots());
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
// A browser may bring the page back as it was, though the tree was tended or put on the shelf since.
window.addEventListener("pageshow", ({ persisted }) => persisted && window.location.reload());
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
  makeRoom();
  drawAgain = true;
};
window.addEventListener("resize", resize);
resize();
choose("cut");
if (full) say("There is no room in this browser for another tree, so this is the one from before");

function redraw() {
  if (!play) shown = bonsai.age;
  const { bends } = work;
  const { looksAt } = story;
  standIn(potOf(bonsai.deeds.slice(0, looksAt?.deeds), looksAt?.age ?? shown));
  if (bends && !dirty) tree.showBent(work.underWay!, bends, shown);
  else {
    tree.show(work.underWay ?? bonsai.deeds.slice(0, looksAt?.deeds), looksAt?.age ?? shown);
    work.forget();
  }
  dirty = false;
  asks.amount = 0;
  // What lies under a branch darkens a moment later, when the hand rests.
  if (!bends) shade.update();
  drawAgain = true;
}

/** For how long the first tree has been asking, and how brightly. */
const asks = { seconds: 0, amount: 0 };
/** Lights what it asks for, as long as the hand is not on the tree. */
const ask = (seconds: number) => {
  const wish = play || answers || story.open || pots.open || work.busy || work.points || work.tool !== "cut" ? undefined : wished();
  if (!wish) return void (asks.amount = 0);
  asks.seconds += seconds;
  const breathes = !calm.matches && asks.seconds < ASKS.lasts;
  const amount = ASKS.lit - (breathes ? ASKS.breathes * Math.cos((asks.seconds / ASKS.every) * 2 * Math.PI) : 0);
  if (amount === asks.amount) return;
  asks.amount = amount;
  tree.glow(wish, amount);
  drawAgain = true;
};

const leaf = new THREE.Vector3();
/** Steps back until the whole tree is in the picture, which on a phone the usual view is too close for. It never goes closer. */
const stepBack = () => {
  const { camera } = orbit;
  camera.updateMatrixWorld();
  let out = 0;
  for (const { path } of tree.limbs) {
    for (const point of path) {
      leaf.fromArray(point).add(tree.group.position).project(camera);
      out = Math.max(out, Math.abs(leaf.x), leaf.y);
    }
  }
  if (out > FILLS) orbit.nudge(0, 0, out / FILLS);
};
/** So once, for the tree that came. */
let arrived = true;

let last = performance.now();
/** When the light last followed the clock. */
let lit = last;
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
    if (arrived) stepBack();
    arrived = false;
    if (play) rests = time + took / GROWING_TAKES;
  }
  if (over?.answers) showAnswers(over.from, over.to);
  if (answers) {
    answers.seconds += seconds;
    const part = Math.min(answers.seconds / GLOWS, 1);
    if (part < 1 || answers.seconds - seconds < GLOWS) {
      tree.glow(answers.which, Math.sin(Math.PI * part) * 0.8);
      drawAgain = true;
    }
    if (answers.seconds > READS) {
      if (words.textContent === answers.words) say(hint());
      answers = undefined;
    }
  }
  ask(seconds);
  if (seasons.step(seconds) || (evening && time - lit > LIGHT_MS)) {
    lit = time;
    turn();
    drawAgain = true;
  }
  if (work.step(seconds)) drawAgain = true;
  if (tree.step(seconds)) drawAgain = true;
  if (orbit.step(seconds)) drawAgain = true;
  // It borrows the canvas for a moment, so the tree itself is drawn again right after.
  if (pictures.step()) drawAgain = true;
  if (!drawAgain) return;
  drawAgain = false;
  renderer.render(scene, orbit.camera);
  document.body.dataset.ready = String(renderer.info.render.triangles);
});

if (import.meta.env.DEV) Object.assign(window, { bonsai: { tree: () => tree, orbit, stage, state: () => bonsai, work, playing: () => play !== undefined } });
