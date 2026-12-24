import "../gift.css";
import type { Scene } from "three";
import type { OrbitCamera } from "../render/camera";
import { climb } from "../sim/math";
import type { Vessel } from "../sim/vessel";
import type { Arrival } from "./arrival";
import type { MomentSounds } from "./momentSounds";
import { NOW, RESTS, type Extra } from "./extras/extra";

export interface Table {
  scene: Scene;
  orbit: OrbitCamera;
  vessel: Vessel;
  /** For whoever asked their computer for less movement. */
  calm(): boolean;
  /** What the cloth sounds like. */
  heard: Pick<MomentSounds, "clothAhead" | "clothOpens">;
  /** Lets some warm light fall on everything, from 0 to 1. */
  warm(amount: number): void;
  /** The jar is unwrapped. It is saved from here on, if this browser keeps it. */
  accepted(kept: boolean): void;
}

/** The knot and the tag come into the picture with this much more distance. */
const FURTHER = 1.24;
/** The words come when the cloth has fallen, in milliseconds. */
const WORDS_MS = 2600;
const BAR_MS = 5200;
/** The light warms while the cloth falls, stays so for a while, and then becomes the jar's own again. In seconds. */
const WARMS = { from: 0.4, over: 3, stays: 12, leaves: 14 } as const;
/** The light is only shown again when it has changed by this much. */
const LIGHT_STEP = 0.02;
const QUICK_MS = 100;

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = "") => {
  const made = document.createElement(tag);
  made.className = className;
  made.textContent = text;
  return made;
};

/**
 * The first moment with a gift: a wrapped jar, a tag that says from whom, and
 * one touch to open it. Nothing else is on the page until then. What the sender
 * wrote is only ever put there as text.
 */
export function layOnTable(arrival: Arrival, { scene, orbit, vessel, calm, heard, warm, accepted }: Table): Extra {
  const { gift } = arrival;
  const wrapping = arrival.createWrapping(vessel, gift.state.seed);
  scene.add(wrapping.group);
  const near = orbit.view();
  orbit.travel({ distance: near.distance * FURTHER, at: { ...near.at, y: near.at.y + 0.3 } });

  document.body.classList.add("wrapped");
  const touch = element("button", "gift");
  touch.type = "button";
  const tag = element("span", "gift-tag");
  tag.append(element("strong", "", "For you"), element("span", "", gift.from ? `a jar from ${gift.from}` : "a jar from somebody who thought of you"), element("small", "", "Touch it to open"));
  touch.append(tag);
  document.body.append(touch);
  touch.focus({ preventScroll: true });

  let wrapped = true;
  if (!calm()) heard.clothAhead();
  let since = 0;
  let shown = 0;
  const open = () => {
    if (!wrapped) return;
    wrapped = false;
    const kept = arrival.accept();
    accepted(kept !== "not kept");
    wrapping.open(calm());
    if (!calm()) heard.clothOpens();
    touch.classList.add("opened");
    window.setTimeout(() => {
      orbit.travel(near);
      touch.remove();
      document.body.append(noteOf(gift, kept));
    }, calm() ? 0 : WORDS_MS);
    window.setTimeout(() => {
      document.body.classList.replace("wrapped", "unwrapped");
      window.setTimeout(() => document.body.classList.remove("unwrapped"), 1500);
    }, calm() ? 0 : BAR_MS);
  };
  touch.addEventListener("click", open);

  return {
    step({ seconds }) {
      const moved = wrapping.step(seconds);
      if (wrapped || since > WARMS.from + WARMS.over + WARMS.stays + WARMS.leaves) return moved ? NOW : RESTS;
      since += seconds;
      const comes = climb((since - WARMS.from) / WARMS.over);
      const goes = climb((since - WARMS.from - WARMS.over - WARMS.stays) / WARMS.leaves);
      const next = Math.round((comes * (1 - goes)) / LIGHT_STEP) * LIGHT_STEP;
      if (next === shown) return moved ? NOW : QUICK_MS;
      shown = next;
      // Too much of it turns water green.
      warm(vessel.water === undefined ? next : next / 2);
      return NOW;
    },
    cover: {
      shows: true,
      get open() {
        return wrapped;
      },
      key({ key }) {
        if (wrapped && (key === "Enter" || key === " ")) open();
        return wrapped;
      },
    },
  };
}

function noteOf({ from, words }: Arrival["gift"], kept: ReturnType<Arrival["accept"]>): HTMLElement {
  const note = element("div", "gift-note");
  note.setAttribute("role", "status");
  if (words) {
    note.append(element("p", "gift-words", words));
    if (from) note.append(element("p", "gift-from", from));
  }
  const now = {
    kept: "It is yours now, and goes on growing here while you are away.",
    "kept beside others": "It is yours now, and goes on growing here. The jar you had is on your shelf.",
    "not kept": "This browser can't keep it, so it will be gone when you leave. The link still works in another browser.",
  }[kept];
  const close = element("button", "", "Thank you");
  close.type = "button";
  close.addEventListener("click", () => note.remove());
  note.append(element("p", "", now), close);
  return note;
}
