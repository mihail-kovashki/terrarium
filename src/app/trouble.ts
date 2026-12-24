import { VERSION } from "./release";

const NO_GRAPHICS =
  "This browser can't draw in 3D right now, so there is no jar to see. It often helps to switch on graphics acceleration in the browser's settings, or to use another browser. Nothing in your jar was changed.";
const NOT_STARTED = "The game couldn't start. That is often only the connection, and loading the page again helps.";

const canDraw = (): boolean => {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
};

/** Says why there is no jar, in place of a page with buttons that do nothing. */
export function showTrouble(): void {
  const drawn = canDraw();
  document.querySelector("#trouble-text")!.textContent = drawn ? NOT_STARTED : NO_GRAPHICS;
  document.querySelector("#trouble-version")!.textContent = `Version ${VERSION}`;
  document.querySelector("#trouble-again")!.addEventListener("click", () => window.location.reload());
  document.querySelector<HTMLElement>("#trouble")!.hidden = false;
  document.body.classList.add("troubled");
}
