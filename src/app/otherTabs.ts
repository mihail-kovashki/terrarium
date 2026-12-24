import { SAVE_KEY } from "./storage";

const PAUSE_MS = 1000;
/** Set while the page loads again, so that it can say where the work went. */
const KEPT = "terrarium.keptAside";

/**
 * When another tab saves the jar, this one is out of date and must not write
 * over it. It stops saving, then opens the newer jar once the other tab has gone
 * quiet, or when the player comes back to this one. Whatever was done here and
 * not saved yet goes on the shelf first. If that fails, this tab stays as it is.
 */
export function followOtherTabs(stopSaving: () => void, keepAside: (since: number) => "nothing" | "kept" | "not kept"): void {
  /** When this one went out of date. */
  let stale: number | undefined;
  let timer: number | undefined;
  const reload = () => {
    if (stale === undefined || document.visibilityState !== "visible") return;
    const kept = keepAside(stale);
    if (kept === "not kept") return;
    try {
      if (kept === "kept") window.sessionStorage.setItem(KEPT, "yes");
    } catch {
      // It is on the shelf all the same.
    }
    window.location.reload();
  };

  window.addEventListener("storage", (event) => {
    if (event.key !== SAVE_KEY && event.key !== null) return;
    stale ??= Date.now();
    stopSaving();
    window.clearTimeout(timer);
    timer = window.setTimeout(reload, PAUSE_MS);
  });
  document.addEventListener("visibilitychange", reload);
  window.addEventListener("pagehide", () => {
    // Another tab may have saved a moment ago, and this one leaves before it hears of that.
    keepAside(stale ?? Date.now());
  });
  // A page brought back by the Back button has not heard about saves in between.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
}

/** What to tell the player when their work was just put on the shelf, once. */
export function sayKeptAside(say: (line: string) => void): void {
  try {
    if (!window.sessionStorage.getItem(KEPT)) return;
    window.sessionStorage.removeItem(KEPT);
    say("This jar was changed in another window at the same time. The jar as you had it here is on your shelf.");
  } catch {
    // Then nothing was put aside with a word to say about it.
  }
}
