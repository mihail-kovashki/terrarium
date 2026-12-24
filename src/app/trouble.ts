import { VERSION } from "./release";

const NO_GRAPHICS =
  "This browser can't draw in 3D right now, so there is no jar to see. It often helps to switch on graphics acceleration in the browser's settings, or to use another browser. Nothing in your jar was changed.";
/** Set when the page was loaded again by itself. The script in index.html, which is there before everything else, uses it as well. */
const AGAIN = "terrarium.again";

/**
 * Loads the page once more when a part of the game could not be fetched. After
 * an update, a page that the browser still had asks for parts that are gone.
 * Returns whether it does, because the second time it is something else, and so
 * it is in a browser that can't draw.
 */
function loadAgain(): boolean {
  if (!canDraw()) return false;
  try {
    if (window.sessionStorage.getItem(AGAIN) !== null) return false;
    window.sessionStorage.setItem(AGAIN, "yes");
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** A part of the game, once it is here. If it is gone, the page loads again and nothing goes on until then. */
export const fetched = <T>(part: Promise<T>): Promise<T> =>
  part.catch((error: unknown) => {
    if (!loadAgain()) throw error;
    return new Promise<T>(() => {});
  });

/** The game is there, so after the next update it may load again by itself once more. */
export function started(): void {
  try {
    window.sessionStorage.removeItem(AGAIN);
  } catch {
    // Then there was no note either.
  }
}

const canDraw = (): boolean => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

/** Says why there is no jar, in place of a page with buttons that do nothing. */
export function showTrouble(): void {
  // The page says by itself that the game could not start.
  if (!canDraw()) document.querySelector("#trouble-text")!.textContent = NO_GRAPHICS;
  document.querySelector("#trouble-version")!.textContent = `Version ${VERSION}`;
  document.querySelector("#trouble-again")!.addEventListener("click", () => window.location.reload());
  document.querySelector<HTMLElement>("#trouble")!.hidden = false;
  document.body.classList.add("troubled");
}
