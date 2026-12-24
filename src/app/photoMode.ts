import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import { createPhoto } from "../render/photo";
import type { JarState } from "../sim/state";
import { ageOf } from "./age";
import { download, share, sharesPictures } from "./download";
import type { FilmBar, Filmed } from "./filmBar";
import { nameOfJar, renameJar } from "./names";
import { tint } from "./tint";

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  orbit: OrbitCamera;
  state: JarState;
  /** What the pointer is on, if it is on anything in the jar. */
  under(event: MouseEvent): THREE.Vector3 | undefined;
  /** Called before it opens, to put everything down. */
  opening(): void;
  /** Only with the experiment "film": lets the jar be filmed. */
  filmed?: Filmed;
}

/** Width over height. The free one takes the shape of the window. */
const FRAMES = { free: undefined, square: 1, portrait: 4 / 5, card: 3 / 2 } as const;
type FrameName = keyof typeof FRAMES;

/** The longer side of a saved picture, in pixels. A phone has less memory, and less to show it on. */
const LARGE = { computer: 3840, phone: 2880 } as const;
/** The widest the lens opens, in units of the jar. */
const WIDEST = 0.16;
const FURTHER = 3;
/** Below the frame of a postcard is its paper, in pixels. */
const CAPTION = 24;
/** Time for each frame of the preview, in milliseconds. */
const BUDGET = 10;
/** A postcard's paper, for each pixel of the picture's width: around it, and below. */
const PAPER = { edge: 0.035, foot: 0.085 };
/** Each picture of a film is made of this many, and of more the softer it is. */
const FILM_SAMPLES = { least: 8, more: 40 };

/** Hides everything but the jar, for taking a picture of it. */
export function createPhotoMode({ renderer, scene, orbit, state, under, opening, filmed }: Options) {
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
  /** A picture that is ready to be shared, until something about it changes. */
  let ready: File | undefined;
  let press: { x: number; y: number } | undefined;

  /** Begins the picture on the screen again, because something about it changed. */
  const restart = () => {
    ready = undefined;
    photo?.restart();
  };

  /** Where the picture is in the window. The bar below is left out of it, and so is a little space around. */
  let below = 0;
  const area = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = FRAMES[chosen];
    if (!ratio) return { x: 0, y: 0, width, height };
    // On a phone the bar has several rows. While a film is chosen there is another bar, and the picture stays where it was.
    if (!bar.hidden) below = height - bar.getBoundingClientRect().top + (chosen === "card" ? CAPTION : 0);
    const [most, tall] = [width - 48, height - 48 - Math.max(below, 102)];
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

  /** Where the whole vessel is on the page: its left, top, right and bottom. */
  const outline = (camera = orbit.camera) => {
    const { vessel } = state.soil;
    const wide = Math.max(...vessel.outer.map(([radius]) => radius)) + (vessel.base ? 0.2 : 0);
    const [across, deep] = [vessel.half.x - vessel.innerRadius + wide, vessel.half.z - vessel.innerRadius + wide];
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    camera.updateMatrixWorld();
    for (const y of [-(vessel.base ?? 0), vessel.rim]) {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const at = new THREE.Vector3(Math.cos(angle) * across, y, Math.sin(angle) * deep).project(camera);
        const [px, py] = [((at.x + 1) / 2) * canvas.clientWidth, ((1 - at.y) / 2) * canvas.clientHeight + (camera.view?.offsetY ?? 0)];
        box.left = Math.min(box.left, px);
        box.right = Math.max(box.right, px);
        box.top = Math.min(box.top, py);
        box.bottom = Math.max(box.bottom, py);
      }
    }
    return box;
  };
  const isWhole = (seen: ReturnType<typeof outline>) =>
    seen.left >= 0 && seen.right <= canvas.clientWidth && seen.top >= -20 && seen.bottom <= canvas.clientHeight + 20;
  /** How far the camera was moved back for a frame, and the picture up. */
  let [back, moved] = [1, 0];
  const undoFit = () => {
    if (back !== 1) orbit.nudge(0, 0, 1 / back);
    orbit.raise(0);
    [back, moved] = [1, 0];
  };
  /** Brings a jar that is seen whole into the frame as a whole. A close-up is left as it is. */
  const fit = () => {
    // The bar has another row with it, which leaves less room.
    name.hidden = chosen !== "card";
    undoFit();
    if (chosen === "free") return;
    const seen = outline();
    if (!isWhole(seen)) return;
    const part = area();
    const room = 0.92;
    back = Math.max((seen.right - seen.left) / (part.width * room), (seen.bottom - seen.top) / (part.height * room), 1);
    if (back !== 1) {
      const before = orbit.view().distance;
      orbit.nudge(0, 0, back);
      // What really came of it is what has to be undone.
      back = orbit.view().distance / before;
    }
    const now = outline();
    moved = (now.top + now.bottom) / 2 - (part.y + part.height / 2);
    orbit.raise(moved);
  };

  const layOut = () => {
    const { x, y, width, height } = area();
    frame.hidden = chosen === "free";
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    for (const button of frameButtons) button.setAttribute("aria-pressed", String(button.dataset.frame === chosen));
    caption.hidden = chosen !== "card";
    caption.textContent = [name.value.trim(), ageOf(state)].filter(Boolean).join(", ");
    restart();
  };

  const show = (next: boolean) => {
    if (next === open) return;
    if (next) opening();
    if (!next) undoFit();
    open = next;
    if (!open && film?.open) film.close();
    // A small upright frame needs more distance than the game allows.
    orbit.controls.maxDistance *= open ? FURTHER : 1 / FURTHER;
    document.body.classList.toggle("photographing", open);
    bar.hidden = !open;
    frame.hidden = true;
    message.textContent = "";
    if (!open) {
      photo?.rest();
      return;
    }
    photo ??= createPhoto(renderer, scene);
    // Without it, taking pictures works as ever.
    prepareFilm().then(() => {
      // One more button may have changed the height of the bar.
      if (!open || chosen === "free") return;
      fit();
      layOut();
    }, () => {});
    focus.copy(orbit.controls.target);
    name.value = nameOfJar(state.seed);
    fit();
    layOut();
  };

  /** The picture as a canvas. A postcard gets a paper border with the jar's name and age. */
  const develop = async (): Promise<HTMLCanvasElement> => {
    message.textContent = "Taking the picture…";
    // Lets the words appear before the graphics card is busy.
    await new Promise((done) => window.setTimeout(done, 60));
    const part = area();
    const most = Math.min(LARGE[window.matchMedia("(pointer: coarse)").matches ? "phone" : "computer"], renderer.capabilities.maxTextureSize);
    const scale = most / Math.max(part.width, part.height);
    const [width, height] = [Math.round(part.width * scale), Math.round(part.height * scale)];
    const image = photo!.take({ ...shot(), frame: part }, width, height);
    const edge = chosen === "card" ? Math.round(width * PAPER.edge) : 0;
    const foot = chosen === "card" ? Math.round(width * PAPER.foot) : 0;
    const paper = Object.assign(document.createElement("canvas"), { width: width + edge * 2, height: height + edge + foot });
    mount(image, paper, edge, foot);
    return paper;
  };
  /** Lays a picture on its paper, with the caption below when there is room for one. */
  const mount = (image: ImageData, paper: HTMLCanvasElement, edge: number, foot: number) => {
    const { width, height } = image;
    const ink = paper.getContext("2d")!;
    ink.fillStyle = "#fbfaf4";
    ink.fillRect(0, 0, paper.width, paper.height);
    const plain = Object.assign(document.createElement("canvas"), { width, height });
    // An ink landscape has a filter over the page. Safari has none for a canvas, so there it is worked out by hand.
    const { filter } = canvas.style;
    if (filter && !("filter" in ink)) tint(image, filter);
    plain.getContext("2d")!.putImageData(image, 0, 0);
    ink.filter = filter || "none";
    ink.drawImage(plain, edge, edge);
    ink.filter = "none";
    if (foot > 0) {
      ink.fillStyle = "#5b594c";
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.font = `500 ${Math.round(foot * 0.3)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      ink.fillText(caption.textContent ?? "", paper.width / 2, height + edge + foot / 2);
    }
  };
  const picture = async (): Promise<Blob> => {
    const paper = await develop();
    return new Promise((done, failed) => paper.toBlob((blob) => (blob ? done(blob) : failed(new Error("no picture"))), "image/png"));
  };

  /** The name for a file. */
  const title = () => name.value.trim().replace(/[^\p{L}\p{N} -]/gu, "") || "terrarium";
  /** Films what the player sees now. The camera of the game stays where it is, and a copy of it goes round. */
  const lens = (width: number, height: number, turns: boolean) => {
    const card = chosen === "card";
    const inner = card ? Math.round(width / (1 + PAPER.edge * 2)) : width;
    const edge = Math.floor((width - inner) / 2);
    const foot = card ? Math.round(inner * PAPER.foot) : 0;
    const [wide, high] = [width - edge * 2, height - edge - foot];
    const paper = Object.assign(document.createElement("canvas"), { width, height });
    const still = { ...shot(), frame: area(), focus: focus.clone() };
    const camera = orbit.camera.clone();
    const around = orbit.controls.target.clone();
    const samples = Math.round(FILM_SAMPLES.least + (still.aperture / WIDEST) * FILM_SAMPLES.more);
    const up = new THREE.Vector3(0, 1, 0);
    const from = orbit.camera.position.clone().sub(around);
    const go = (turned: number) => {
      camera.position.copy(from).applyAxisAngle(up, -turned).add(around);
      camera.lookAt(around);
      camera.updateMatrixWorld();
    };
    if (turns && isWhole(outline())) {
      // A long tank is wider from its corner. It should stay in the picture all the way round.
      const { x, y, width: across, height: tall } = still.frame;
      const middle = { x: x + across / 2, y: y + tall / 2 + (camera.view?.offsetY ?? 0) };
      let wider = 1;
      for (let i = 0; i < 16; i++) {
        go((i / 16) * Math.PI * 2);
        const { left, right, top, bottom } = outline(camera);
        wider = Math.max(wider, (Math.max(middle.x - left, right - middle.x) * 2) / across, (Math.max(middle.y - top, bottom - middle.y) * 2) / tall);
      }
      from.multiplyScalar(wider);
    }
    return (turned: number) => {
      go(turned);
      mount(photo!.take({ ...still, camera }, wide, high, samples), paper, edge, foot);
      return paper;
    };
  };
  let film: FilmBar | undefined;
  const filmButton = document.querySelector<HTMLButtonElement>("#photo-film")!;
  /** Finds out whether this browser can make films, the first time that somebody might want one. */
  const prepareFilm = once(async () => {
    if (!filmed) return;
    const { createFilmBar } = await import("./filmBar");
    film = await createFilmBar({
      jar: {
        ...filmed,
        rest() {
          filmed.rest();
          photo?.restart();
        },
      },
      ratio() {
        const { width, height } = area();
        return chosen === "card" ? (1 + PAPER.edge * 2) / (height / width + PAPER.edge + PAPER.foot) : width / height;
      },
      lens,
      title,
      closed: () => void (bar.hidden = !open),
    });
    filmButton.hidden = !film;
  });
  filmButton.addEventListener("click", () => {
    message.textContent = "";
    bar.hidden = true;
    film?.choose();
  });

  const save = async () => {
    try {
      const file = ready ?? new File([await picture()], `${title()}.png`, { type: "image/png" });
      if (sharesPictures(file)) {
        ready = file;
        message.textContent = "";
        const went = await share(file);
        if (went === "late") message.textContent = "Ready. Press Save again to keep or send it";
        if (went !== "failed") return;
      }
      download(file.name, file);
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

  blur.addEventListener("input", restart);
  name.addEventListener("input", () => {
    renameJar(state.seed, name.value);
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
      fit();
      layOut();
    });
  }
  document.querySelector("#photo-save")!.addEventListener("click", () => void save());
  document.querySelector("#photo-copy")!.addEventListener("click", () => void copy());
  document.querySelector("#photo-done")!.addEventListener("click", () => show(false));
  document.querySelector("#view-picture")!.addEventListener("click", () => show(true));
  window.addEventListener("resize", () => {
    if (!open) return;
    fit();
    layOut();
  });
  canvas.addEventListener("pointerdown", ({ clientX: x, clientY: y }) => void (press = { x, y }));
  canvas.addEventListener("click", (event) => {
    if (!open || !press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) return;
    const point = under(event);
    if (!point) return;
    focus.copy(point);
    restart();
  });

  let pace = 2;
  return {
    get open() {
      return open;
    },
    toggle: () => show(!open),
    /** Draws the picture while it is open. The jar itself stands still. */
    step(moved: boolean) {
      if (!photo || film?.busy) return;
      if (moved) restart();
      if (photo.done) return;
      const began = performance.now();
      photo.preview(shot(), moved ? 1 : Math.round(pace));
      // As many steps in each frame as this computer manages.
      const spent = performance.now() - began;
      pace = Math.min(Math.max(pace * (spent > BUDGET ? 0.8 : 1.1), 1), 8);
    },
    /** Returns whether the key was one of ours. While it is open, all of them are. */
    key(event: KeyboardEvent): boolean {
      if (film?.open && event.key !== "p") {
        if (event.key === "Escape") film.escape();
        return true;
      }
      if (event.key === "p" || (open && event.key === "Escape")) show(!open);
      else if (open && event.key === "Enter") void save();
      return open || event.key === "p";
    },
  };
}

function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}
