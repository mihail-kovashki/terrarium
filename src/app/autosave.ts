const DELAY_MS = 400;

/** Saves soon after a change, however long changes keep coming, and at once when the page is left. */
export function createAutosave(save: () => void) {
  let timer: number | undefined;

  const flush = () => {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
    save();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  window.addEventListener("pagehide", flush);

  return {
    changed() {
      timer ??= window.setTimeout(flush, DELAY_MS);
    },
  };
}
