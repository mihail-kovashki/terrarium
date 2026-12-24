import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";
import { keep, readKept } from "./kept";

const TOLD = "terrarium.toldAboutCopies";
/** A jar of this age is one that somebody came back to. */
const OLD_ENOUGH = 3 * DAY_MS;
/** Arriving is for looking at the jar, and for whatever has changed in it. */
const AFTER_MS = 8000;
const AGAIN_MS = 3000;

/** Safari itself, on a Mac or a phone. Others put its name in theirs as well. */
export const isSafari = (agent: string): boolean =>
  /Version\/[\d.]+.*Safari\//.test(agent) && !/Chrom|Android|CriOS|FxiOS|Edg|OPR/.test(agent);

/** Whether this is a jar that somebody would miss, in a browser that may clear it. */
export const mayBeCleared = (agent: string, { age, items }: Pick<JarState, "age" | "items">): boolean =>
  isSafari(agent) && age >= OLD_ENOUGH && items.length > 0;

/**
 * Safari clears what a page has kept after seven days of use without a visit.
 * This says so once, when there is a jar to lose, and then never again. It
 * doesn't suggest adding the game to the Dock, because the jar would not come
 * along: https://developer.apple.com/videos/play/wwdc2023/10120/
 */
export function createCopyHint(state: JarState): void {
  const alone = window.matchMedia("(display-mode: standalone)").matches;
  if (alone || !mayBeCleared(navigator.userAgent, state) || readKept(TOLD) !== null) return;
  const line = document.querySelector<HTMLElement>("#copy-hint")!;
  const close = () => void (line.hidden = true);
  document.querySelector("#copy-hint-save")!.addEventListener("click", () => {
    document.querySelector<HTMLButtonElement>("#save-copy")!.click();
    close();
  });
  document.querySelector("#copy-hint-close")!.addEventListener("click", close);

  const speak = () => {
    // One thing at a time: what has changed in the jar comes first, and so does a jar that isn't being kept at all.
    const others = [...document.querySelectorAll<HTMLElement>("#noticed, #unsaved")];
    if (document.hidden || others.some((other) => !other.hidden && other.textContent!.trim() !== "")) {
      window.setTimeout(speak, AGAIN_MS);
      return;
    }
    line.hidden = false;
    keep(TOLD, "yes");
  };
  window.setTimeout(speak, AFTER_MS);
}
