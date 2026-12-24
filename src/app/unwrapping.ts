import "../gift.css";
import type { Scene } from "three";
import type { OrbitCamera } from "../render/camera";
import { climb } from "../sim/math";
import type { JarState } from "../sim/state";
import type { Vessel } from "../sim/vessel";
import { senderOf } from "../sim/parcel";
import type { Accepted, Arrival } from "./arrival";
import { sayChanges } from "./changeWords";
import { keepMineToo } from "./comingBack";
import { browserStore } from "./kept";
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
  /** Says something about some of the things in the jar, and leads to the first of them. */
  show(line: string, ids: readonly number[]): void;
  /** The jar is unwrapped. It is saved from here on, if this browser keeps it. */
  accepted(kept: boolean, as: JarState | undefined): void;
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
export function layOnTable(arrival: Arrival, { scene, orbit, vessel, calm, heard, warm, show, accepted }: Table): Extra {
  const { gift } = arrival;
  const wrapping = arrival.createWrapping(vessel, gift.state.seed);
  scene.add(wrapping.group);
  const near = orbit.view();
  orbit.travel({ distance: near.distance * FURTHER, at: { ...near.at, y: near.at.y + 0.3 } });

  document.body.classList.add("wrapped");
  const touch = element("button", "gift");
  touch.type = "button";
  const tag = element("span", "gift-tag");
  const { name } = senderOf(gift);
  const lines = {
    new: ["For you", name ? `a jar from ${name}` : "a jar from somebody who thought of you", ""],
    takes: ["Your jar is back", name ? `from ${name}` : "", "You haven't changed yours meanwhile, so this one takes its place."],
    beside: ["Your jar is back", name ? `from ${name}` : "", "You have changed yours meanwhile, so you will have both."],
    own: ["Your own link", "", "This is how it looks to whoever opens it."],
    again: ["You have this jar already", name ? `from ${name}` : "", "Nothing changes in yours."],
    older: ["Your jar is back", "", ""],
  }[arrival.how];
  tag.append(element("strong", "", lines[0]), ...(lines[1] ? [element("span", "", lines[1])] : []), ...(lines[2] ? [element("em", "", lines[2])] : []), element("small", "", "Touch it to open"));
  touch.append(tag);
  document.body.append(touch);
  touch.focus({ preventScroll: true });

  let wrapped = true;
  /** It was only looked at, so nothing can be done with it. */
  let only = false;
  if (!calm()) heard.clothAhead();
  let since = 0;
  let shown = 0;
  /** The cloth is gone and the light is the jar's own again. */
  const over = () => since > WARMS.from + WARMS.over + WARMS.stays + WARMS.leaves;
  const open = () => {
    if (!wrapped) return;
    wrapped = false;
    const kept = arrival.accept();
    const looked = kept === "own" || kept === "again" || kept === "older";
    // Nothing of a jar that was only looked at is saved, so its tools stay away as well.
    only = looked;
    if (!looked) accepted(kept !== "not kept", arrival.kept);
    wrapping.open(calm());
    if (!calm()) heard.clothOpens();
    touch.classList.add("opened");
    window.setTimeout(() => {
      orbit.travel(near);
      touch.remove();
      document.body.append(noteOf(arrival, kept, show));
    }, calm() ? 0 : WORDS_MS);
    if (looked) return;
    window.setTimeout(() => {
      document.body.classList.replace("wrapped", "unwrapped");
      window.setTimeout(() => document.body.classList.remove("unwrapped"), 1500);
    }, calm() ? 0 : BAR_MS);
  };
  touch.addEventListener("click", open);

  return {
    step({ seconds }) {
      const moved = wrapping.step(seconds);
      if (wrapped || over()) return moved ? NOW : RESTS;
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
    passing: () => !over(),
    cover: {
      shows: true,
      get open() {
        return wrapped || only;
      },
      key({ key }) {
        if (wrapped && (key === "Enter" || key === " ")) open();
        return wrapped || only;
      },
    },
  };
}

function noteOf({ gift, changes, by }: Arrival, kept: Accepted, show: Table["show"]): HTMLElement {
  const { name, words } = senderOf(gift);
  const note = element("div", "gift-note");
  note.setAttribute("role", "status");
  if (words) {
    note.append(element("p", "gift-words", words));
    if (name) note.append(element("p", "gift-from", name));
  }
  // That it grows here, and how to find it again, is said once this note is gone (`wayBack.ts`).
  const now = {
    new: "It is yours now.",
    "new, with others": "It is yours now. The jar you had is on your shelf.",
    takes: "It has taken the place of yours.",
    beside: "Yours, as you had it, is on your shelf.",
    own: "Nothing has changed here. Your jar is as you left it.",
    again: "You had this jar already, and yours is as you left it.",
    older: "The jar has gone on meanwhile, so nothing has changed here.",
    "not kept": "This browser can't keep it, so it will be gone when you leave. The link still works in another browser.",
  }[kept];
  const says = element("p", "", now);
  const press = (text: string, does: () => void) => {
    const button = element("button", "", text);
    button.type = "button";
    button.addEventListener("click", does);
    return button;
  };
  if (kept === "takes" && changes) {
    const line = sayChanges(changes, by);
    note.append(element("p", "gift-changes", line));
    // What is new comes first, and then what stands somewhere else.
    const ids = [...changes.added, ...changes.moved].map(({ id }) => id);
    if (ids.length > 0) {
      const lead = press("Show me", () => {
        note.remove();
        show(line, ids);
      });
      note.append(says, lead, " ");
    } else note.append(says);
  } else note.append(says);
  if (kept === "takes") {
    const both = press("Keep mine as well", () => {
      const done = keepMineToo(browserStore(), Date.now());
      says.textContent = done ? "Yours, as you had it, is on your shelf." : "This browser has no room for both. Yours is still kept, and the Jar menu has it.";
      both.remove();
    });
    note.append(both, " ");
  }
  if (kept === "own" || kept === "again" || kept === "older") note.append(press("Back to my jar", () => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    window.location.reload();
  }));
  else note.append(press("Thank you", () => note.remove()));
  return note;
}
