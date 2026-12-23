import { SAVE_KEY } from "./storage";

const PAUSE_MS = 1000;

/**
 * When another tab saves the jar, this one is out of date and must not write
 * over it. It stops saving, then opens the newer jar once the other tab has gone
 * quiet, or when the player comes back to this one.
 */
export function followOtherTabs(stopSaving: () => void): void {
  let stale = false;
  let timer: number | undefined;
  const reload = () => {
    if (stale && document.visibilityState === "visible") window.location.reload();
  };

  window.addEventListener("storage", (event) => {
    if (event.key !== SAVE_KEY && event.key !== null) return;
    stale = true;
    stopSaving();
    window.clearTimeout(timer);
    timer = window.setTimeout(reload, PAUSE_MS);
  });
  document.addEventListener("visibilitychange", reload);
  // A page brought back by the Back button has not heard about saves in between.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
}
