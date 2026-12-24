import * as THREE from "three";
import { createGestures } from "../app/gestures";
import { heldAbove } from "../app/pointer";
import type { OrbitCamera } from "../render/camera";
import { addCut, rounded, type Bonsai } from "../sim/bonsai/keep";
import { sproutsAfter } from "../sim/bonsai/sprout";
import { forwardAt, pointAt, radiusAt, takesLast, toStrip, type Cut, type Deed, type Limb, type Wire } from "../sim/bonsai/tree";
import { HABITS } from "../sim/bonsai/kinds";
import type { SeasonName } from "../sim/season";
import { climb, ease, lerp } from "../sim/math";
import { bendTowards, heldAt, onScreen, type Bent } from "./bend";
import { createBuds, wakesAt } from "./buds";
import { createShears, type Bite } from "./shears";
import type { Spot, TreeView } from "./treeView";
import { LAST, whatGoes } from "./words";

export type Tool = "cut" | "clip" | "wire";

/** Clipping leaves this much of a twig, which is enough for it to sprout again. */
const SNIP = 0.5;
/** A stroke clips at places this many pixels apart, however few of them the browser reports. */
const EVERY_PX = 7;
/** A pointer that goes further than this was not meant to stay where it is. A finger is never quite still. */
const SLIPS = { mouse: 6, touch: 12 } as const;
/** A finger that stays this long in one place has taken hold. Before that it may be turning the tray, or be the first of two. In seconds. */
const TAKES_HOLD = 0.18;
/** A finger that lifts sooner than this has not seen what is lit under it, so it only shows that. In seconds. */
const SEEN = 0.5;
/** A second tap this close to the first, in pixels, means the same place. */
const SAME_PX = 40;
/** How long the shears take to go through the thinnest and the thickest wood, in seconds. */
const THROUGH = [0.09, 0.42] as const;
/** How far below dead wood one may point and still mean it. */
const NEAR_DEAD = 0.07;
/** Bending less than this is none. */
const LEAST_BENT = 0.02;

/** With a finger, the branch that lights up is the one that bends. */
const YOURS = "This branch will bend. Move slowly, or lift to leave it";
const WAITS = "Hold here to bend the lit branch, or tap another one";

const isTwig = ({ order, length }: Limb) => order >= 2 && length > 0.03;
/** Where bare wood never wakes, what was shortened once is left, and only what grew from there is clipped. */
const isTip = (limb: Limb) => isTwig(limb) && limb.cutAt === undefined;
/** The finest twigs are for clipping. A click on their leaves means the branch that they stand on. */
const canCut = ({ order }: Limb) => order <= 2;
const canBend = ({ order, length }: Limb) => order <= 2 && length > 0.08;

/** The same place after the tree was drawn anew. */
interface Place {
  name: string;
  from: number;
}

type Hold = { x: number; y: number; since: number; touch: boolean; at: number } & (
  | { how: "cut"; aims: boolean; spot: Spot | undefined; again: boolean }
  | { how: "clip"; works: boolean; lastX: number; lastY: number; next: Spot[]; deeds: Deed[] }
  | { how: "wire"; works: boolean; again: boolean; place: Place; from: readonly [number, number]; hand: [number, number]; bent: Bent; deed: Wire | undefined }
);

interface Options {
  canvas: HTMLCanvasElement;
  orbit: OrbitCamera;
  tree(): TreeView;
  /** The tree as it is kept. */
  bonsai(): Bonsai;
  /** The season that a cut is made in, if the tree has any. */
  season(): SeasonName | undefined;
  /** Brings the tree up to the present, and returns its age. */
  begin(): number;
  /** Keeps what was done, as one step for Undo. */
  done(deeds: readonly Deed[], what: Tool): void;
  /** Draws the tree again, with `underWay` if there is any. */
  redraw(): void;
  say(text: string | undefined): void;
  calm(): boolean;
  /** The cut that is meant by pointing here, which may be a larger one. */
  means(spot: Spot): Spot;
  /** Whether the hands rest, because what is shown is not the tree of today. */
  rests(): boolean;
}

/** The hands: what the pointer does to the tree with each tool, and the shears that show it. */
export function createWork({ canvas, orbit, tree, bonsai, season, begin, done, redraw, say, calm, means, rests }: Options) {
  const { camera, controls } = orbit;
  const deeds = () => bonsai().deeds;
  const cutOf = (limb: string, from: number, at: number): Cut => {
    const now = season();
    return { do: "cut", at, limb, from: rounded(from), ...(now && { in: now }) };
  };
  /** With what the tree does by itself about the cuts of this moment. */
  const answered = (after: readonly Deed[], at: number): Deed[] => [...after, ...sproutsAfter(bonsai(), after, at)];
  const shears = createShears();
  const buds = createBuds();
  let tool: Tool = "cut";
  let hold: Hold | undefined;
  /** A quick tap only shows what would go or what would bend, and waits there for another touch. */
  let waits: (Place & { x: number; y: number }) | undefined;
  let marked: Spot | undefined;
  /** Where the mouse was when that was lit. */
  let over: { x: number; y: number } | undefined;
  /** The shears are closing here. */
  let closing: (Place & { at: number; seconds: number; lasts: number }) | undefined;
  /** Seconds since the last twig was clipped, which opens and closes the shears. */
  let clipped = Infinity;
  let moved = true;

  const pick = (x: number, y: number, finger = false) => {
    const spot = tree().pick(x, y, camera, window.innerWidth, window.innerHeight, tool === "cut" ? canCut : tool === "clip" ? (HABITS[bonsai().kind].wakens ? isTwig : isTip) : canBend, tool === "clip" ? undefined : marked?.limb, finger && tool !== "clip");
    if (!spot || tool !== "cut") return spot;
    const meant = means(spot);
    // Dead wood in its bark is stripped as a whole. Its end may be short, so pointing right below it is enough, or anywhere on a trunk that can't be cut further down.
    const { dead } = tree().limbs[meant.limb]!;
    const from = dead && (meant.from > dead.from - NEAR_DEAD || takesLast(tree().limbs, meant.limb, meant.from, bonsai().kind)) ? Math.max(meant.from, dead.from) : meant.from;
    return toStrip(tree().limbs, meant.limb, from) ?? meant;
  };
  const placeOf = ({ limb, from }: Spot): Place => ({ name: tree().limbs[limb]!.name, from });
  const spotOf = ({ name, from }: Place): Spot | undefined => {
    const limb = tree().limbs.findIndex((one) => one.name === name);
    return limb < 0 ? undefined : { limb, from };
  };
  /** The branch that bends when it is held here. */
  const takes = (x: number, y: number) => {
    const waiting = waits && Math.hypot(x - waits.x, y - waits.y) < SAME_PX ? spotOf(waits) : undefined;
    return waiting ?? pick(x, y, true);
  };
  const mark = (spot: Spot | undefined) => {
    const goes = spot && tool === "clip" ? { ...spot, from: tree().limbs[spot.limb]!.length * SNIP } : spot && tool === "wire" ? { ...spot, from: 0 } : spot;
    marked = goes;
    tree().mark(goes);
    moved = true;
    if (tool === "cut") say(goes && whatGoes(tree().limbs, goes, tree().age, bonsai().kind));
  };

  /** Everything goes back to how it was before this touch. */
  const cancel = () => {
    const had = underWay() !== undefined;
    hold = undefined;
    waits = undefined;
    controls.enabled = true;
    canvas.classList.remove("bending");
    mark(undefined);
    if (!had) return;
    tree().sweep();
    redraw();
  };
  /** What is being done and not yet kept. */
  const underWay = (): readonly Deed[] | undefined => {
    if (hold?.how === "clip" && hold.deeds.length > 0) return hold.deeds;
    if (hold?.how === "wire" && hold.deed) return [...deeds(), hold.deed];
    return undefined;
  };

  // Two fingers look around, whatever the first of them began. This listens before the tools do.
  const gestures = createGestures({ canvas, orbit, interrupt: cancel });

  // Cutting

  const cut = (spot: Spot, at: number) => {
    const { limbs } = tree();
    const limb = limbs[spot.limb]!;
    waits = undefined;
    if (toStrip(limbs, spot.limb, spot.from)) {
      marked = undefined;
      return done([...deeds(), { do: "strip", at, limb: limb.name, from: rounded(spot.from) }], "cut");
    }
    if (takesLast(limbs, spot.limb, spot.from, bonsai().kind)) return say(LAST);
    const thick = radiusAt(limb, spot.from, at);
    closing = { ...placeOf(spot), at, seconds: 0, lasts: calm() ? 0 : lerp(...THROUGH, ease(0.004, 0.07, thick)) };
    moved = true;
  };
  /** The branch falls when the blades meet. */
  const cutThrough = () => {
    if (!closing) return;
    const { name, from, at } = closing;
    closing = undefined;
    const spot = spotOf({ name, from });
    if (!spot) return;
    tree().drop([spot]);
    marked = undefined;
    done(answered(addCut(deeds(), cutOf(name, from, at), tree().limbs[spot.limb]!.regrows), at), "cut");
  };

  // Clipping

  const clipAlong = (stroke: Hold & { how: "clip" }, x: number, y: number) => {
    const { limbs } = tree();
    const [dx, dy] = [x - stroke.lastX, y - stroke.lastY];
    const steps = Math.max(Math.ceil(Math.hypot(dx, dy) / EVERY_PX), 1);
    for (let i = 1; i <= steps; i++) {
      const spot = pick(stroke.lastX + (dx * i) / steps, stroke.lastY + (dy * i) / steps);
      if (!spot || stroke.next.some(({ limb }) => limb === spot.limb)) continue;
      const limb = limbs[spot.limb]!;
      // A shoot that grew where this stroke already cut does not exist yet, but what is left of the twig does.
      if (limb.cutAt === stroke.at || (limb.again && limb.again.at > stroke.at)) continue;
      stroke.next.push({ limb: spot.limb, from: limb.length * SNIP });
    }
    stroke.lastX = x;
    stroke.lastY = y;
  };
  /** Once for each picture, all that the stroke has reached since the last one. */
  const clipNow = (stroke: Hold & { how: "clip" }) => {
    if (stroke.next.length === 0) return;
    const { limbs } = tree();
    tree().drop(stroke.next);
    if (stroke.deeds.length === 0) stroke.deeds = [...deeds()];
    for (const { limb, from } of stroke.next) stroke.deeds = addCut(stroke.deeds, cutOf(limbs[limb]!.name, from, stroke.at), limbs[limb]!.regrows) as Deed[];
    stroke.next = [];
    clipped = 0;
    redraw();
    mark(pick(stroke.lastX, stroke.lastY));
  };

  // Bending

  const screenAt = new THREE.Vector3();
  const project = (x: number, y: number, z: number) => onScreen(screenAt.set(x, y, z).add(tree().group.position), camera, window.innerWidth, window.innerHeight);
  /** Returns whether the branch still gives way. */
  const bend = (held: Hold & { how: "wire" }, seconds: number): boolean => {
    const spot = spotOf(held.place);
    if (!spot) return false;
    const limb = tree().limbs[spot.limb]!;
    const next = bendTowards(held.bent, { limb, from: Math.min(held.place.from, limb.length), hand: held.hand, now: tree().age, seconds, project });
    if (Math.hypot(next.turn - held.bent.turn, next.rise - held.bent.rise) < 4e-4) return false;
    held.bent = next;
    held.deed = { do: "wire", at: held.at, limb: held.place.name, turn: rounded(next.turn), rise: rounded(next.rise) };
    redraw();
    return true;
  };

  const start = (event: PointerEvent) => {
    if (event.button !== 0 || hold || rests()) return;
    cutThrough();
    const [x, y] = [event.clientX, event.clientY];
    const lit = marked && over?.x === x && over.y === y ? placeOf(marked) : undefined;
    // This may draw the tree anew, and then nothing is lit.
    const at = begin();
    const touch = event.pointerType === "touch";
    const again = touch && waits !== undefined && Math.hypot(x - waits.x, y - waits.y) < SAME_PX;
    // What is lit is what falls, even where the hand would now mean something else.
    const spot = touch ? takes(x, y) : ((tool === "cut" && lit && spotOf(lit)) || pick(x, y));
    waits = undefined;
    mark(spot);
    if (!spot) return;
    const common = { x, y, since: event.timeStamp, touch, at };
    if (tool === "cut") hold = { ...common, how: "cut", aims: false, spot, again };
    else if (tool === "clip") {
      hold = { ...common, how: "clip", works: !touch, lastX: x, lastY: y, next: [], deeds: [] };
      if (!touch) clipAlong(hold, x, y);
      controls.enabled = false;
    } else {
      const place = placeOf(spot);
      const limb = tree().limbs[spot.limb]!;
      place.from = heldAt(limb, spot.from);
      const from = project(...pointAt(limb, place.from));
      if (touch) say(YOURS);
      hold = { ...common, how: "wire", works: false, again, place, from, hand: [...from], bent: { turn: 0, rise: 0 }, deed: undefined };
      if (!touch) controls.enabled = false;
    }
    canvas.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (gestures.active) return;
    const [x, y] = [event.clientX, event.clientY];
    if (!hold) {
      if (event.pointerType === "touch" || closing || rests()) return;
      const spot = event.target === canvas && !event.buttons ? pick(x, y) : undefined;
      canvas.classList.toggle("cutting", !!spot);
      if (spot || marked) mark(spot);
      over = { x, y };
      return;
    }
    const gone = Math.hypot(x - hold.x, y - hold.y);
    // By when it happened, and not by when a slow computer came to it.
    const early = (event.timeStamp - hold.since) / 1000 < TAKES_HOLD;
    const slipped = gone > SLIPS[hold.touch ? "touch" : "mouse"];
    if (hold.how === "cut") {
      if (hold.aims && !(slipped && early)) {
        const [right, down] = heldAbove(event, gone);
        hold.spot = pick(x + right, y + down, hold.touch);
        mark(hold.spot);
      } else if (slipped) {
        // It turns the tray instead.
        cancel();
      }
    } else if (hold.how === "clip") {
      if (slipped) hold.works = true;
      if (hold.works) clipAlong(hold, x, y);
    } else {
      if (slipped && hold.touch && (controls.enabled || early) && !hold.works) return cancel();
      if (slipped && !hold.works) {
        hold.works = true;
        mark(undefined);
        canvas.classList.add("bending");
      }
      hold.hand = [hold.from[0] + x - hold.x, hold.from[1] + y - hold.y];
    }
  };

  const end = (event: PointerEvent) => {
    if (!hold) return;
    const was = hold;
    if (was.how === "clip") {
      // A finger that only tapped a twig clips that one.
      if (!was.works) clipAlong(was, was.x, was.y);
      clipNow(was);
    }
    const all = underWay();
    hold = undefined;
    controls.enabled = true;
    canvas.classList.remove("bending");
    if (was.how === "cut") {
      if (!was.spot) return mark(undefined);
      const seen = (event.timeStamp - was.since) / 1000 > SEEN;
      if (!was.touch || seen || was.again) return cut(was.spot, was.at);
      waits = { ...placeOf(was.spot), x: was.x, y: was.y };
      const { limbs } = tree();
      const { limb, from } = was.spot;
      const what = whatGoes(limbs, was.spot, was.at, bonsai().kind);
      say(what === LAST ? what : `${what}. Tap again to ${toStrip(limbs, limb, from) ? "strip it" : "cut it here"}`);
      return;
    }
    if (was.how === "wire" && was.touch && !was.works) {
      // Only shown so far. Another tap in the same place means that it was not the right one.
      const spot = was.again ? pick(was.x, was.y, true) : spotOf(was.place);
      if (!spot) return mark(undefined);
      mark(spot);
      waits = { ...placeOf(spot), x: was.x, y: was.y };
      return say(WAITS);
    }
    if (was.how === "wire" && was.deed && Math.hypot(was.deed.turn, was.deed.rise) < LEAST_BENT) redraw();
    else if (all) done(was.how === "clip" ? answered(all, was.at) : all, was.how);
    if (was.touch) mark(undefined);
  };

  canvas.addEventListener("pointerdown", start, { capture: true });
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  // The browser took the finger away, which the player did not.
  window.addEventListener("pointercancel", cancel);
  controls.addEventListener("start", () => {
    if (waits) cancel();
  });

  const bite: Bite = { at: new THREE.Vector3(), forward: new THREE.Vector3(), radius: 0 };
  /** Where the shears belong now. */
  const bites = (): Bite | undefined => {
    const spot = closing ? spotOf(closing) : tool === "wire" ? undefined : marked;
    const limb = spot && tree().limbs[spot.limb];
    if (!limb) return undefined;
    const from = Math.min(spot.from, limb.length);
    bite.at.fromArray(pointAt(limb, from)).add(tree().group.position);
    bite.forward.fromArray(forwardAt(limb, from));
    bite.radius = radiusAt(limb, from, tree().age);
    return bite;
  };

  return {
    /** What it shows in the scene beside the tree. */
    shows: [shears.group, buds.mesh],
    get tool() {
      return tool;
    },
    /** While this is so, the tree does not grow. */
    get busy() {
      return hold !== undefined || closing !== undefined;
    },
    /** Whether something on the tree is lit because the hand is there. */
    get points() {
      return marked !== undefined;
    },
    /** The name of the branch that is being bent. */
    get bends() {
      return hold?.how === "wire" && hold.deed ? hold.place.name : undefined;
    },
    get underWay() {
      return underWay();
    },
    choose(next: Tool) {
      cutThrough();
      cancel();
      tool = next;
    },
    cancel,
    /** Finishes a cut that is still on its way through the wood. */
    finish: cutThrough,
    /** The tree was drawn anew, so what was marked on it is gone. */
    forget() {
      marked = undefined;
      waits = undefined;
    },
    step(seconds: number): boolean {
      if (hold?.touch && (performance.now() - hold.since) / 1000 > TAKES_HOLD) {
        if (hold.how === "cut") hold.aims = true;
        else if (hold.how === "clip") hold.works = true;
        controls.enabled = false;
      }
      if (hold?.how === "clip") clipNow(hold);
      const bends = hold?.how === "wire" && hold.works && bend(hold, seconds);
      let closed = 0;
      if (closing) {
        closing.seconds += seconds;
        const part = Math.min(closing.seconds / (closing.lasts || 1e-6), 1);
        closed = climb(part);
        if (part === 1) cutThrough();
      } else if (tool === "clip" && clipped < 0.2) {
        clipped += seconds;
        closed = Math.sin(Math.PI * Math.min(clipped / 0.2, 1));
      }
      const was = moved;
      moved = false;
      const cuts = tool === "cut" && !closing && marked ? tree().limbs[marked.limb] : undefined;
      const wakes = buds.step(
        seconds,
        cuts && !cuts.dead ? `${cuts.name} ${marked!.from}` : undefined,
        () => wakesAt(bonsai(), cutOf(cuts!.name, marked!.from, tree().age), cuts!.regrows),
        tree().group.position,
        camera,
      );
      return [wakes, shears.step(seconds, bites(), closed, camera, calm()), bends, closing !== undefined, closed > 0, was].includes(true);
    },
  };
}
