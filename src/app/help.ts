/** These come with an experiment. */
const [LAYERS, MIST] = ["Layers", "Mist"];
const SCISSORS = "Scissors, to cut a stem where you like";

import { keyNames } from "./keyNames";

const KEYS: readonly (readonly [group: string, keys: readonly (readonly [keys: string, does: string])[]])[] = [
  [
    "Look",
    [
      ["Drag, arrows", "Turn the jar"],
      ["Right drag", "Move sideways"],
      ["Double click", "Look closer there"],
      ["H", "The whole jar"],
      ["V  T", "From the front, from above"],
      ["F", "Closer to what is chosen"],
      ["P", "Take a picture. Click to focus"],
      ["L", "All your jars, on the shelf"],
    ],
  ],
  [
    "Things",
    [
      ["⇧ click", "Choose several"],
      ["⇧ drag", "Draw a frame around several"],
      ["⌘A", "Choose everything"],
      ["N  ⇧N", "The next thing, the one before"],
      ["⌘D  ⌥ drag", "Copy"],
      ["⌘C  ⌘V", "Copy to another jar"],
      ["⇧ place", "Keep one in hand to place more"],
      ["R", "Another shape of its kind"],
      ["X", SCISSORS],
      ["G", "Group, or take a group apart"],
      ["⌘ click", "One thing out of a group"],
      ["⌫", "Remove"],
    ],
  ],
  [
    "Precision",
    [
      ["← ↑ → ↓", "Nudge. ⇧ further, ⌥ finer"],
      [",  .", "Turn"],
      ["<  >", "Tilt"],
      ["-  =", "Smaller, larger, also in the hand"],
      ["Page ↑ ↓", "Lift, bury"],
      ["E", "Precise tools"],
    ],
  ],
  [
    "Ground",
    [
      ["S", "Shape the ground"],
      ["1 – 8", "Choose a brush"],
      ["[  ]", "Size of the brush"],
      ["⇧", "Smooth, with any brush"],
      ["⌥", "Swap raise and dig"],
      ["Arrows, Space", "Move the brush, use it"],
    ],
  ],
  [
    LAYERS,
    [
      ["B", "Pour layers at the glass"],
      ["Drag", "With the stick, draw in them by hand, or a pattern all around"],
    ],
  ],
  [
    MIST,
    [
      ["W", "Spray the glass and the leaves"],
      ["⇧ drag", "Wipe the glass with a finger"],
      ["Space", "Spray what is in the middle"],
    ],
  ],
  [
    "Always",
    [
      ["⌘Z  ⇧⌘Z", "Undo, redo"],
      ["M", "Sound"],
      ["Esc", "Put everything down"],
      ["?", "This list"],
    ],
  ],
];

/** A card with every key and gesture. Nothing in it is needed to play. It says which of them are only being `tried`. */
export function createHelp(tried: boolean): HTMLDialogElement {
  const dialog = document.querySelector<HTMLDialogElement>("#help")!;
  const groups = document.createElement("div");
  for (const [title, keys] of KEYS) {
    const group = document.createElement("section");
    const heading = document.createElement("h2");
    const list = document.createElement("dl");
    heading.textContent = tried && (title === LAYERS || title === MIST) ? `${title}, while being tried` : title;
    for (const [key, does] of keys) {
      const [term, detail] = [document.createElement("dt"), document.createElement("dd")];
      term.textContent = keyNames(key);
      detail.textContent = keyNames(does);
      list.append(term, detail);
    }
    group.append(heading, list);
    groups.append(group);
  }
  const close = document.createElement("button");
  close.type = "button";
  close.className = "leave";
  close.title = "Close (Esc)";
  close.setAttribute("aria-label", "Close");
  close.innerHTML = `<svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15" /></svg>`;
  dialog.append(groups, close);
  for (const button of document.querySelectorAll<HTMLElement>("button[title]")) button.title = keyNames(button.title);
  // A click anywhere puts it away.
  dialog.addEventListener("click", () => dialog.close());
  document.querySelector("#view-help")!.addEventListener("click", () => dialog.showModal());
  return dialog;
}
