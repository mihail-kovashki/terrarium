import * as THREE from "three";
import type { OrbitCamera } from "../render/camera";
import { createPhoto } from "../render/photo";
import type { JarState, View } from "../sim/state";
import { ageOf } from "./age";
import { angles } from "./angles";
import { foundDoor } from "./doors";
import { download, share, sharesPictures } from "./download";
import type { FilmBar, Filmed } from "./filmBar";
import { keep, readKept } from "./kept";
import { nameOfJar, renameJar } from "./names";
import { createReady, type Ready } from "./readyPictures";
import type { Extent } from "./sight";
import { tint } from "./tint";
import { isTabbing } from "./focusTrail";

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  orbit: OrbitCamera;
  state: JarState;
  /** What the pointer is on, if it is on anything in the jar. */
  under(event: MouseEvent): THREE.Vector3 | undefined;
  /** Called before it opens, to put everything down. */
  opening(): void;
  /** Everything that stands in the jar. */
  things(): readonly THREE.Object3D[];
  /** With the experiment "day" or "film": lets the picture have another hour. */
  light?: { hour(): number; changes(): boolean; pose(hour: number | undefined): void } | undefined;
  /** Only with the experiment "angles": what stands in the jar, for finding good pictures of it. */
  extents?: (() => Extent[]) | undefined;
  /** Only with the experiment "film": lets the jar be filmed. */
  filmed?: Filmed;
}

/** Width over height. The free one takes the shape of the window, and a postcard is upright where the window is. */
const FRAMES = {
  free: () => undefined,
  square: () => 1,
  portrait: () => 4 / 5,
  card: () => (window.innerWidth < window.innerHeight ? 4 / 5 : 3 / 2),
} as const;
type FrameName = keyof typeof FRAMES;
/** Remembers the last frame, for the next picture. */
const FRAME = "terrarium.photoFrame";

/** The longer side of a saved picture, in pixels. A phone has less memory, and less to show it on. */
const LARGE = { computer: 3840, phone: 2880 } as const;
/** The part of the frame that the jar and what stands in it take. */
const FILLS = 0.86;
/** Above the frame, between it and the bar, and for the paper below a postcard. */
const AROUND = { top: 24, bottom: 34, foot: 44 };
/** A picture that somebody sends is a photograph, and this is ten times smaller than without any loss. */
const PHOTOGRAPH = { type: "image/jpeg", ending: "jpg", quality: 0.93 };

/** The widest the lens opens, in units of the jar. */
const WIDEST = 0.16;
/** Time for each frame of the preview, in milliseconds. */
const BUDGET = 10;
/** A postcard's paper, for each pixel of the picture's width: around it, and below. */
const PAPER = { edge: 0.035, foot: 0.085 };
/** The room for small pictures that are ready to choose from, and up to how wide a window they are above. The style sheet has the same. */
const READY_ROOM = { beside: 132, above: 70 };
const NARROW = 760;
/** They are small, and this is fine enough for them. */
const READY_SAMPLES = 10;
/** Each picture of a film is made of this many, and of more the softer it is. */
const FILM_SAMPLES = { least: 8, more: 40 };

const byFinger = matchMedia("(pointer: coarse)").matches;

/** Hides everything but the jar, for taking a picture of it. */
export function createPhotoMode({ renderer, scene, orbit, state, under, opening, filmed, things, light, extents }: Options) {
  const canvas = renderer.domElement;
  const bar = document.querySelector<HTMLElement>("#photo")!;
  const blur = document.querySelector<HTMLInputElement>("#photo-blur")!;
  const name = document.querySelector<HTMLInputElement>("#photo-name")!;
  const frame = document.querySelector<HTMLElement>("#photo-frame")!;
  const caption = document.querySelector<HTMLElement>("#photo-caption")!;
  const message = document.querySelector<HTMLElement>("#photo-message")!;
  const hour = document.querySelector<HTMLInputElement>("#photo-light")!;
  const lightLabel = document.querySelector<HTMLElement>("#photo-light-label")!;
  const moreButton = document.querySelector<HTMLButtonElement>("#photo-more")!;
  const rest = document.querySelector<HTMLElement>("#photo-rest")!;
  const saveButton = document.querySelector<HTMLButtonElement>("#photo-save")!;
  const sendButton = document.querySelector<HTMLButtonElement>("#photo-send")!;
  const copyButton = document.querySelector<HTMLButtonElement>("#photo-copy")!;
  const frameButtons = [...bar.querySelectorAll<HTMLButtonElement>("[data-frame]")];
  let photo: ReturnType<typeof createPhoto> | undefined;
  let open = false;
  const last = readKept(FRAME) ?? "";
  let chosen: FrameName = last in FRAMES ? (last as FrameName) : "card";
  const focus = new THREE.Vector3();
  /** The last picture made, for as long as nothing in it has changed. */
  let ready: File | undefined;
  let press: { x: number; y: number } | undefined;

  /** Begins the picture on the screen again, because something about it changed. */
  const restart = () => {
    ready = undefined;
    covered = undefined;
    photo?.restart();
  };

  /** Where the picture is in the window. The bar below is left out of it, and so is a little space around. */
  let below = 0;
  const area = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = FRAMES[chosen]();
    if (!ratio) return { x: 0, y: 0, width, height };
    // On a phone the bar has several rows. While a film is chosen there is another bar, and the picture stays where it was.
    if (!bar.hidden) below = height - bar.getBoundingClientRect().top;
    // The ready pictures stand to the left of it, or in a row above it on a phone.
    const narrow = width <= NARROW;
    const top = AROUND.top + (extents && narrow ? READY_ROOM.above : 0);
    const [most, tall] = [width - (extents && !narrow ? 2 * READY_ROOM.beside : 48), Math.max(height - below - top - AROUND.bottom - (chosen === "card" ? AROUND.foot : 0), 120)];
    const wide = Math.min(most, tall * ratio);
    return { x: (width - wide) / 2, y: top + (tall - wide / ratio) / 2, width: wide, height: wide / ratio };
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
    const straight = { x: vessel.half.x - vessel.innerRadius, z: vessel.half.z - vessel.innerRadius };
    // Every third step up the glass is close enough, with the foot and the rim.
    const rings = vessel.outer.filter((_, i) => i % 3 === 0 || i === vessel.outer.length - 1).map(([radius, y]) => ({ radius, y }));
    if (vessel.base) rings.push({ radius: Math.max(...vessel.outer.map(([radius]) => radius)) + 0.2, y: -vessel.base });
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    camera.updateMatrixWorld();
    for (const { radius, y } of rings) {
      const [across, deep] = [straight.x + radius, straight.z + radius];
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
  /** The same view, moved and drawn back until the jar and all that is in it fill the frame. */
  const framed = (view: View): View => {
    const part = area();
    const camera = orbit.camera.clone();
    camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, middleOf(part), canvas.clientWidth, canvas.clientHeight);
    let { distance, at } = view;
    for (let i = 0; i < 4; i++) {
      stand(camera, { ...view, distance, at });
      const { left, right, top, bottom } = everything(camera);
      const grows = Math.max((right - left) / (part.width * FILLS), (bottom - top) / (part.height * FILLS));
      const unit = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / canvas.clientHeight;
      // What `everything` gives back is where things would be if the picture were not moved up.
      at = { ...at, y: at.y + ((canvas.clientHeight / 2 - (top + bottom) / 2) * unit) / Math.max(Math.sin(view.polar), 0.3) };
      distance *= grows;
    }
    return { ...view, distance, at };
  };
  /** How far the picture is moved up on the page, so that its middle is in the middle of the frame. */
  const middleOf = ({ y, height }: { y: number; height: number }) => canvas.clientHeight / 2 - (y + height / 2);
  const isWhole = (seen: ReturnType<typeof outline>) =>
    seen.left >= 0 && seen.right <= canvas.clientWidth && seen.top >= -20 && seen.bottom <= canvas.clientHeight + 20;
  /** The outline together with whatever stands out of the vessel, such as a tree in a low bowl. */
  const everything = (camera = orbit.camera) => {
    const seen = outline(camera);
    const box = new THREE.Box3();
    const at = new THREE.Vector3();
    for (const thing of things()) {
      box.setFromObject(thing);
      if (box.isEmpty()) continue;
      for (let i = 0; i < 8; i++) {
        at.set(box[i & 1 ? "max" : "min"].x, box[i & 2 ? "max" : "min"].y, box[i & 4 ? "max" : "min"].z).project(camera);
        const [x, y] = [((at.x + 1) / 2) * canvas.clientWidth, ((1 - at.y) / 2) * canvas.clientHeight + (camera.view?.offsetY ?? 0)];
        seen.left = Math.min(seen.left, x);
        seen.right = Math.max(seen.right, x);
        seen.top = Math.min(seen.top, y);
        seen.bottom = Math.max(seen.bottom, y);
      }
    }
    return seen;
  };
  /** Whether the jar was seen whole when the picture began. A close-up is left as it is. */
  let whole = false;
  /** Whether the player has found a view of their own, which then stays. */
  let own = false;
  orbit.controls.addEventListener("start", () => void (own = open));
  /** Brings the jar and all that is in it into the frame. */
  const fit = () => {
    if (!whole || own) return;
    const part = area();
    const middle = part.x + part.width / 2;
    // Coming nearer changes how much nearer things grow, so it takes a few steps.
    for (let i = 0; i < 4; i++) {
      const { left, right, top, bottom } = everything();
      const wide = Math.max(middle - left, right - middle) * 2;
      orbit.nudge(0, 0, Math.max(wide / (part.width * FILLS), (bottom - top) / (part.height * FILLS)));
    }
    const { top, bottom } = everything();
    orbit.raise((top + bottom) / 2 - (part.y + part.height / 2));
  };
  /** What the jar covers on the page, until the picture changes. */
  let covered: ReturnType<typeof outline> | undefined;
  /** A drag that begins on the jar turns it, and one that begins beside it moves the picture. */
  const isOnJar = ({ clientX: x, clientY: y }: PointerEvent) => {
    const { left, right, top, bottom } = (covered ??= everything());
    const raised = orbit.camera.view?.offsetY ?? 0;
    return x >= left && x <= right && y >= top - raised && y <= bottom - raised;
  };
  const dragTurns = (turns: boolean) => {
    orbit.controls.mouseButtons.LEFT = turns ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    orbit.controls.touches.ONE = turns ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN;
  };
  /** Goes to where one of the ready pictures was taken from. */
  const goTo = (one: Ready) => {
    own = true;
    orbit.raise(middleOf(area()));
    orbit.travel(one.view);
    focus.set(one.view.at.x, one.view.at.y, one.view.at.z);
    blur.value = String(one.soft);
    if (light?.changes()) {
      hour.value = String(one.hour);
      light.pose(one.hour);
    }
    restart();
  };
  const readyOnes = extents && createReady({
    choose: goTo,
    /** A small one, in its own light. Nobody sees that light, because all of this happens between two pictures. */
    take(one, width) {
      const part = area();
      const camera = orbit.camera.clone();
      camera.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, middleOf(part), canvas.clientWidth, canvas.clientHeight);
      stand(camera, one.view);
      const changes = light?.changes();
      if (changes) light!.pose(one.hour);
      const { x, y, z } = one.view.at;
      const height = Math.round((width * part.height) / part.width);
      const image = photo!.take({ ...shot(), camera, frame: part, focus: new THREE.Vector3(x, y, z), aperture: one.soft ** 1.5 * WIDEST }, width, height, READY_SAMPLES);
      if (changes) light!.pose(Number(hour.value) % 24);
      covered = undefined;
      return image;
    },
  });
  orbit.controls.addEventListener("start", () => readyOnes?.leave());
  const showRest = (shown: boolean) => {
    rest.hidden = !shown;
    moreButton.setAttribute("aria-expanded", String(shown));
  };
  const layOut = () => {
    name.hidden = caption.hidden = chosen !== "card";
    const { x, y, width, height } = area();
    frame.hidden = chosen === "free";
    Object.assign(frame.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    for (const button of frameButtons) button.setAttribute("aria-pressed", String(button.dataset.frame === chosen));
    caption.textContent = [name.value.trim(), ageOf(state)].filter(Boolean).join(", ");
    restart();
  };

  const show = (next: boolean, at?: number) => {
    if (next === open) return;
    if (next) opening();
    open = next;
    if (!open && film?.open) film.close();
    document.body.classList.toggle("photographing", open);
    bar.hidden = !open;
    frame.hidden = true;
    message.textContent = "";
    dragTurns(true);
    showRest(false);
    canvas.style.cursor = "";
    if (open) foundDoor("picture");
    else {
      photo?.rest();
      readyOnes?.clear();
      ready = undefined;
      light?.pose(undefined);
      orbit.raise(0);
      orbit.loosen(false);
      return;
    }
    photo ??= createPhoto(renderer, scene);
    // Without it, taking pictures works as ever.
    prepareFilm().then(() => {
      // One more button may have changed the height of the bar.
      if (!open) return;
      layOut();
      fit();
    }, () => {});
    focus.copy(orbit.controls.target);
    name.value = nameOfJar(state.seed);
    lightLabel.hidden = !light?.changes();
    if (light) hour.value = String(light.hour());
    if (at !== undefined && light?.changes()) {
      hour.value = String(at);
      light.pose(at);
    }
    whole = isWhole(outline());
    own = false;
    orbit.loosen(true);
    layOut();
    fit();
    readyOnes?.lay(
      angles({
        now: { view: orbit.view(), hour: Number(hour.value) % 24, soft: Number(blur.value) },
        extents: extents!(),
        vessel: state.soil.vessel,
        // What fills the frame from top to bottom at a distance of one.
        reach: (2 * Math.tan(THREE.MathUtils.degToRad(orbit.camera.fov / 2)) * area().height) / canvas.clientHeight,
        ratio: area().width / area().height,
        lit: !!light?.changes(),
        framed,
      }),
      canvas.style.filter,
    );
    if (isTabbing()) frameButtons.find((button) => button.dataset.frame === chosen)?.focus();
  };

  /** The picture as a canvas. A postcard gets a paper border with the jar's name and age. */
  const develop = async (): Promise<HTMLCanvasElement> => {
    message.textContent = "Taking the picture…";
    // Lets the words appear before the graphics card is busy.
    await new Promise((done) => window.setTimeout(done, 60));
    orbit.arrive();
    const part = area();
    const most = Math.min(LARGE[byFinger ? "phone" : "computer"], renderer.capabilities.maxTextureSize);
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
  const picture = async (type: string, quality?: number): Promise<Blob> => {
    const paper = await develop();
    return new Promise((done, failed) => paper.toBlob((blob) => (blob ? done(blob) : failed(new Error("no picture"))), type, quality));
  };

  /** The name for a file. */
  const title = () => name.value.trim().replace(/[^\p{L}\p{N} -]/gu, "") || "terrarium";
  /** Films what the player sees now. The camera of the game stays where it is, and a copy of it goes round. */
  const lens = (width: number, height: number, turns: boolean) => {
    orbit.arrive();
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
    const towards = new THREE.Vector3();
    const go = (turned: number) => {
      // Around the middle of the jar, also when the picture was moved, or the jar would swing through it.
      camera.position.copy(from).add(around).applyAxisAngle(up, -turned);
      camera.lookAt(towards.copy(around).applyAxisAngle(up, -turned));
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
          restart();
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

  const photograph = async (): Promise<File> => {
    const { type, ending, quality } = PHOTOGRAPH;
    return (ready ??= new File([await picture(type, quality)], `${title()}.${ending}`, { type }));
  };
  /** Opens the sheet for sharing, and returns whether that worked. */
  const pass = async (file: File, button: HTMLButtonElement): Promise<boolean> => {
    message.textContent = "";
    const went = await share(file);
    // The browser only shares right after a press, and a picture can take longer than that.
    if (went === "late") message.textContent = `The picture is ready. Press ${button.textContent} again`;
    return went !== "failed";
  };
  const send = async () => {
    try {
      if (!(await pass(await photograph(), sendButton))) message.textContent = "It couldn't be sent. Saving works";
    } catch {
      message.textContent = "This picture couldn't be made";
    }
  };
  const save = async () => {
    try {
      const file = await photograph();
      if (sharesPictures(file) && (await pass(file, saveButton))) return;
      download(file.name, file);
      message.textContent = "Saved to your downloads";
    } catch {
      message.textContent = "This picture couldn't be made";
    }
  };
  const copy = async () => {
    try {
      // The browser wants the promise itself, because it asks for the click to be recent.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture("image/png") })]);
      message.textContent = "Copied, ready to paste";
    } catch {
      message.textContent = "This browser couldn't copy it. Saving works";
    }
  };

  blur.addEventListener("input", restart);
  hour.addEventListener("input", () => {
    light?.pose(Number(hour.value) % 24);
    restart();
  });
  moreButton.addEventListener("click", () => showRest(rest.hidden !== false));
  // Whatever is chosen there, its answer appears in the same place.
  rest.addEventListener("click", ({ target }) => {
    if (target instanceof Element && target.closest("button")) showRest(false);
  });
  const example = new File([], `jar.${PHOTOGRAPH.ending}`, { type: PHOTOGRAPH.type });
  // An iPhone keeps pictures through the same sheet that sends them, so one button is enough there.
  if (sharesPictures(example)) saveButton.textContent = "Save or send";
  else sendButton.hidden = !(navigator.canShare?.({ files: [example] }) ?? false);
  // Beside Send, saving can wait on a phone.
  if (byFinger && !sendButton.hidden) rest.append(saveButton);
  // From that sheet a phone copies as well.
  copyButton.hidden = byFinger && (navigator.canShare?.({ files: [example] }) ?? false);
  sendButton.addEventListener("click", () => void send());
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
      // Pressed again, it goes back to showing everything.
      if (chosen === button.dataset.frame && own) {
        own = false;
        whole = true;
        orbit.center();
      }
      chosen = button.dataset.frame as FrameName;
      keep(FRAME, chosen);
      layOut();
      fit();
    });
  }
  saveButton.addEventListener("click", () => void save());
  copyButton.addEventListener("click", () => void copy());
  document.querySelector("#photo-done")!.addEventListener("click", () => show(false));
  document.querySelector("#view-picture")!.addEventListener("click", () => show(true));
  const menu = document.querySelector<HTMLDetailsElement>(".jar")!;
  document.querySelector("#take-picture")!.addEventListener("click", () => {
    menu.open = false;
    show(true);
  });
  const makeFilm = document.querySelector<HTMLButtonElement>("#make-film")!;
  makeFilm.hidden = !filmed;
  makeFilm.addEventListener("click", async () => {
    menu.open = false;
    show(true);
    await prepareFilm().catch(() => {});
    if (!open) return;
    if (film) filmButton.click();
    else message.textContent = "This browser can't make films, but a picture works";
  });
  window.addEventListener("resize", () => {
    if (!open) return;
    layOut();
    fit();
  });
  // Before the camera hears of it.
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      press = { x: event.clientX, y: event.clientY };
      if (!open) return;
      showRest(false);
      // A second finger belongs to the drag that has begun.
      if (event.isPrimary) dragTurns(isOnJar(event));
    },
    { capture: true },
  );
  canvas.addEventListener("pointermove", (event) => {
    if (open && event.buttons === 0 && event.pointerType === "mouse") canvas.style.cursor = isOnJar(event) ? "grab" : "move";
  });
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
    /** Opens it in the light of another hour, which can be changed there like any other. */
    openAt: (at: number) => show(true, at),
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
      if (open && event.key === "Escape" && !rest.hidden) showRest(false);
      else if (event.key === "p" || (open && event.key === "Escape")) show(!open);
      else if (open && event.key === "Enter") void save();
      return open || event.key === "p";
    },
  };
}

/** Puts a camera where a view is seen from. */
function stand(camera: THREE.PerspectiveCamera, { at, distance, polar, azimuth }: View): void {
  const middle = new THREE.Vector3(at.x, at.y, at.z);
  camera.position.setFromSphericalCoords(distance, polar, azimuth).add(middle);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
}

function once<T>(make: () => Promise<T>): () => Promise<T> {
  let made: Promise<T> | undefined;
  return () => (made ??= make());
}
