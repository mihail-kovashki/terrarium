import { keep } from "./kept";
import { LAST_LOOK, type LastLook } from "./waiting";

/** Points of the picture from top to bottom. It stands there for less than a second, and melts into the real jar. */
const HIGH = 560;

/** For when the jar may have changed and there is no new picture of it. No picture is better than an old one. */
export const forgetLook = (): void => keep(LAST_LOOK, "");

/** Keeps how the jar looks, for the moment before it can be drawn the next time. `canvas` must have been drawn just now. */
export function keepLook(canvas: HTMLCanvasElement, look: Omit<LastLook, "picture" | "width" | "height">): void {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  const small = document.createElement("canvas");
  small.height = Math.min(HIGH, canvas.height);
  small.width = Math.round((small.height * width) / height);
  small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height);
  keep(LAST_LOOK, JSON.stringify({ ...look, width, height, picture: small.toDataURL("image/webp", 0.7) } satisfies LastLook));
}
