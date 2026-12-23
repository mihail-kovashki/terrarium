import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import { createPhoto } from "../render/photo";
import { DAY_MS } from "../sim/growth";
import type { JarState } from "../sim/state";

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  orbit: OrbitCamera;
  state: JarState;
  /** What the pointer is on, if it is on anything in the jar. */
  under(event: MouseEvent): THREE.Vector3 | undefined;
  /** Called before it opens, to put everything down. */
  opening(): void;
}

/** Width over height. The free one takes the shape of the window. */
const FRAMES = { free: undefined, square: 1, portrait: 4 / 5, card: 3 / 2 } as const;
type FrameName = keyof typeof FRAMES;

/** The longer side of a saved picture, in pixels. */
const LARGE = 3840;
/** The widest the lens opens, in units of the jar. */
const WIDEST = 0.16;
const NAMES_KEY = "terrarium.names";
/** Time for each frame of the preview, in milliseconds. */
const BUDGET = 10;

/** Hides everything but the jar, for taking a picture of it. */
export function createPhotoMode({ renderer, scene, orbit, state, under, opening }: Options) {
  const canvas = renderer.domElement;
  const bar = document.querySelector<HTMLElement>("#photo")!;
  const blur = document.querySelector<HTMLInputElement>("#photo-blur")!;
  const name = document.querySelector<HTMLInputElement>("#photo-name")!;
  const frame = document.querySelector<HTMLElement>("#photo-frame")!;
  const caption = document.querySelector<HTMLElement>("#photo-caption")!;
  const message = document.querySelector<HTMLElement>("#photo-message")!;
  const frameButtons = [...bar.querySelectorAll<HTMLButtonElement>("[data-frame]")];
  let photo: ReturnType<typeof createPhoto> | undefined;
  let open = false;
  let chosen: FrameName = "free";
  const focus = new THREE.Vector3();
  let press: { x: number; y: number } | undefined;

  const names = (): Record<string, string> => {
    try {
      const kept: unknown = JSON.parse(window.localStorage.getItem(NAMES_KEY) ?? "{}");
      return typeof kept === "object" && kept !== null ? (kept as Record<string, string>) : {};
    } catch {
      return {};
    }
  };

  const age = (): string => {
    const days = Math.floor(Math.max(0, ...state.items.map((item) => item.age)) / DAY_MS);
    return days === 0 ? "planted today" : days === 1 ? "one day old" : `${days} days old`;
  };

  /** Where the picture is in the window. The bar below is left out of it, and so is a little space around. */
  const area = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = FRAMES[chosen];
    if (!ratio) return { x: 0, y: 0, width, height };
    const [most, tall] = [width - 48, height - 150];
    const wide = Math.min(most, tall * ratio);
    return { x: (width - wide) / 2, y: 24 + (tall - wide / ratio) / 2, width: wide, height: wide / ratio };
  };
  const shot = () => ({
    camera: orbit.camera,
    frame: { x: 0, y: 0, width: canvas.clientWidth, height: canvas.clientHeight },
    window: { width: canvas.clientWidth, height: canvas.clientHeight },
    focus,
    aperture: Number(blur.value) ** 1.5 * WIDEST,
  });

  const layOut = () => {
    const { x, y, width, height } = area();
    frame.hidden = chosen === "free";
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    for (const button of frameButtons) button.setAttribute("aria-pressed", String(button.dataset.frame === chosen));
    name.hidden = caption.hidden = chosen !== "card";
    caption.textContent = [name.value.trim(), age()].filter(Boolean).join(", ");
    photo?.restart();
  };

  const show = (next: boolean) => {
    if (next === open) return;
    if (next) opening();
    open = next;
    document.body.classList.toggle("photographing", open);
    bar.hidden = !open;
    frame.hidden = true;
    message.textContent = "";
    if (!open) {
      photo?.rest();
      return;
    }
    photo ??= createPhoto(renderer, scene);
    focus.copy(orbit.controls.target);
    name.value = names()[state.seed] ?? "";
    layOut();
  };

  /** The picture as a canvas. A postcard gets a paper border with the jar's name and age. */
  const develop = async (): Promise<HTMLCanvasElement> => {
    message.textContent = "Taking the picture…";
    // Lets the words appear before the graphics card is busy.
    await new Promise((done) => window.setTimeout(done, 60));
    const part = area();
    const most = Math.min(LARGE, renderer.capabilities.maxTextureSize);
    const scale = most / Math.max(part.width, part.height);
    const [width, height] = [Math.round(part.width * scale), Math.round(part.height * scale)];
    const image = photo!.take({ ...shot(), frame: part }, width, height);
    const edge = chosen === "card" ? Math.round(width * 0.035) : 0;
    const foot = chosen === "card" ? Math.round(width * 0.085) : 0;
    const paper = document.createElement("canvas");
    paper.width = width + edge * 2;
    paper.height = height + edge + foot;
    const ink = paper.getContext("2d")!;
    ink.fillStyle = "#fbfaf4";
    ink.fillRect(0, 0, paper.width, paper.height);
    const plain = Object.assign(document.createElement("canvas"), { width, height });
    plain.getContext("2d")!.putImageData(image, 0, 0);
    // An ink landscape has a filter over the page. Safari has none here, and keeps the picture in colour.
    ink.filter = canvas.style.filter || "none";
    ink.drawImage(plain, edge, edge);
    ink.filter = "none";
    if (chosen === "card") {
      ink.fillStyle = "#5b594c";
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.font = `500 ${Math.round(foot * 0.3)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      ink.fillText(caption.textContent ?? "", paper.width / 2, height + edge + foot / 2);
    }
    return paper;
  };
  const picture = async (): Promise<Blob> => {
    const paper = await develop();
    return new Promise((done, failed) => paper.toBlob((blob) => (blob ? done(blob) : failed(new Error("no picture"))), "image/png"));
  };

  const save = async () => {
    try {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await picture());
      link.download = `${name.value.trim().replace(/[^\p{L}\p{N} -]/gu, "") || "terrarium"}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      message.textContent = "Saved to your downloads";
    } catch {
      message.textContent = "This picture couldn't be made";
    }
  };
  const copy = async () => {
    try {
      // The browser wants the promise itself, because it asks for the click to be recent.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture() })]);
      message.textContent = "Copied, ready to paste";
    } catch {
      message.textContent = "This browser couldn't copy it. Saving works";
    }
  };

  blur.addEventListener("input", () => photo?.restart());
  name.addEventListener("input", () => {
    try {
      window.localStorage.setItem(NAMES_KEY, JSON.stringify({ ...names(), [state.seed]: name.value }));
    } catch {
      // The name is only on this picture then.
    }
    layOut();
  });
  // Letters typed here are not the game's shortcuts.
  name.addEventListener("keydown", (event) => {
    if (event.key === "Escape") name.blur();
    event.stopPropagation();
  });
  for (const button of frameButtons) {
    button.addEventListener("click", () => {
      chosen = button.dataset.frame as FrameName;
      layOut();
    });
  }
  document.querySelector("#photo-save")!.addEventListener("click", () => void save());
  document.querySelector("#photo-copy")!.addEventListener("click", () => void copy());
  document.querySelector("#photo-done")!.addEventListener("click", () => show(false));
  document.querySelector("#view-picture")!.addEventListener("click", () => show(true));
  window.addEventListener("resize", () => open && layOut());
  canvas.addEventListener("pointerdown", ({ clientX: x, clientY: y }) => void (press = { x, y }));
  canvas.addEventListener("click", (event) => {
    if (!open || !press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
    const point = under(event);
    if (!point) return;
    focus.copy(point);
    photo?.restart();
  });

  let pace = 2;
  return {
    get open() {
      return open;
    },
    toggle: () => show(!open),
    /** Draws the picture while it is open. The jar itself stands still. */
    step(moved: boolean) {
      if (!photo) return;
      if (moved) photo.restart();
      if (photo.done) return;
      const began = performance.now();
      photo.preview(shot(), moved ? 1 : Math.round(pace));
      // As many steps in each frame as this computer manages.
      const spent = performance.now() - began;
      pace = Math.min(Math.max(pace * (spent > BUDGET ? 0.8 : 1.1), 1), 8);
    },
    /** Returns whether the key was one of ours. While it is open, all of them are. */
    key(event: KeyboardEvent): boolean {
      if (event.key === "p" || (open && event.key === "Escape")) show(!open);
      else if (open && event.key === "Enter") void save();
      return open || event.key === "p";
    },
  };
}
