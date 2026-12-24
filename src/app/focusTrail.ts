/** As many places as one passes on the way into a window and out again. */
const LONGEST = 24;

/** Whether the player goes from place to place with Tab. A click ends that. */
export const isTabbing = (): boolean => document.body.dataset.tabbing !== undefined;

const canTake = (place: HTMLElement): boolean =>
  place.isConnected && !place.matches(":disabled") && !place.closest("[inert]") && place.checkVisibility({ visibilityProperty: true });

/**
 * When a window closes, the place in it that had the focus is gone, and the browser would begin again at the top.
 * This goes back to the last place that is still there. A place in a closed menu is found at the menu's label.
 */
export function keepFocusTrail(): void {
  const { body } = document;
  let trail: HTMLElement[] = [];

  const goBack = (): boolean => {
    if (!isTabbing()) return false;
    const { activeElement: now } = document;
    // The browser may not have noticed yet that the place is gone.
    if (now instanceof HTMLElement && now !== body && canTake(now)) return false;
    const last = trail.at(-1);
    // Still there, so it was let go on purpose, as a name is with Escape.
    if (!last || canTake(last)) return false;
    for (const place of trail.toReversed()) {
      const found = canTake(place) ? place : place.closest("details")?.querySelector("summary");
      if (!found || !canTake(found)) continue;
      found.focus({ preventScroll: true });
      return true;
    }
    return false;
  };

  window.addEventListener("focusin", ({ target }) => {
    if (target instanceof HTMLElement && target !== body) trail = [...trail.filter((place) => place !== target), target].slice(-LONGEST);
  });
  window.addEventListener("keydown", ({ key }) => void (key === "Tab" && (body.dataset.tabbing = "")), { capture: true });
  window.addEventListener("pointerdown", () => void delete body.dataset.tabbing, { capture: true });
  // A window may take a while to close. Then the next Tab leads back.
  window.addEventListener("keydown", (event) => void (event.key === "Tab" && goBack() && event.preventDefault()), { capture: true });
  // The browser notices only with the next picture that a place is gone.
  for (const type of ["keydown", "keyup"] as const) {
    window.addEventListener(type, () => requestAnimationFrame(() => requestAnimationFrame(goBack)), { capture: true });
  }
}
