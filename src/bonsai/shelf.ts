import { keep, readKept, readKeptJson } from "../app/kept";
import { readBonsai, writeBonsai, type Bonsai } from "../sim/bonsai/keep";
import { dayOf } from "../sim/bonsai/story";
import type { TreeKind } from "../sim/bonsai/kinds";
import { pictureButton, type Pictures } from "./pictures";

/** The trees that are not in front of the player, each as its own save. */
const KEY = "terrarium.bonsai.shelf";

/** Also what this version can't read, so that it is never lost. */
const all = (): string[] => {
  const kept = readKeptJson(KEY);
  return Array.isArray(kept) ? kept.filter((one) => typeof one === "string") : [];
};
/** Returns whether the browser really kept it. */
const keepAll = (trees: readonly string[]): boolean => {
  const text = JSON.stringify(trees);
  keep(KEY, text);
  return readKept(KEY) === text;
};

interface Options {
  pictures: Pictures;
  /** The tree in front of the player, brought up to the present. */
  current(): Bonsai;
  /** Whether it is worth keeping. One that nobody touched and that just came is not. */
  worth(bonsai: Bonsai): boolean;
  /** Puts another tree in the tray and keeps it as the current one. Or a new one of this kind. */
  bring(next: Bonsai | TreeKind): void;
  say(text: string): void;
}

/** All the trees somebody has. Taking another one puts the one in the tray on the shelf, and none is ever thrown away. */
export function createShelf({ pictures, current, worth, bring, say }: Options) {
  const panel = document.querySelector<HTMLElement>("#shelf")!;
  const row = document.querySelector<HTMLElement>("#trees")!;
  const opener = document.querySelector<HTMLButtonElement>("#again")!;

  const close = () => {
    if (panel.hidden) return;
    panel.hidden = true;
    row.replaceChildren();
    pictures.stop();
    opener.focus({ preventScroll: true });
  };
  /** Takes the tree with this save from the shelf, or a new one of a kind. */
  const swap = ({ text, kind = "elm" }: { text?: string; kind?: TreeKind }) => {
    const now = current();
    const trees = all();
    // The shelf is written first, so that a tree can be there twice for a moment but never be gone.
    const kept = !worth(now) || keepAll([writeBonsai(now), ...trees]);
    close();
    if (!kept) return say("There is no room in this browser for another tree, so this one stays");
    bring((text !== undefined && readBonsai(text)) || kind);
    if (text === undefined) return;
    const after = all();
    after.splice(after.lastIndexOf(text), 1);
    keepAll(after);
  };
  for (const kind of ["elm", "maple"] as const) document.querySelector(`#new-${kind}`)!.addEventListener("click", () => swap({ kind }));
  document.querySelector("#stay")!.addEventListener("click", close);

  return {
    get open() {
      return !panel.hidden;
    },
    show() {
      const now = current();
      const others = all().flatMap((text) => {
        const bonsai = readBonsai(text);
        // It went on growing on the shelf.
        return bonsai ? [{ text, bonsai: { ...bonsai, age: bonsai.age + Math.max(Date.now() - bonsai.lastSeen, 0) } }] : [];
      });
      const shown = [{ text: undefined, bonsai: now }, ...others].map(({ text, bonsai }) => ({
        ...pictureButton(text === undefined ? "In the tray" : "On the shelf", `Day ${dayOf(bonsai.age, bonsai.since)}`, () => (text === undefined ? close() : swap({ text }))),
        shows: bonsai,
      }));
      shown[0]!.button.setAttribute("aria-pressed", "true");
      row.replaceChildren(...shown.map(({ button }) => button));
      panel.hidden = false;
      row.scrollLeft = 0;
      shown[0]!.button.focus({ preventScroll: true });
      pictures.take(shown);
    },
    close,
  };
}
