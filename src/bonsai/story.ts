import * as THREE from "three";
import { download } from "../app/download";
import type { Bonsai } from "../sim/bonsai/keep";
import { dayOf, momentsOf, type Moment } from "../sim/bonsai/story";
import { TRAY } from "../sim/bonsai/tray";
import { createTreeView, type TreeView } from "./treeView";

/** So many pictures at most, which is two rows in a saved one. */
const MOST = 12;
/** A picture is square, and has this many pixels each way unless the window has fewer. */
const PIXELS = 480;
/** What a picture shows from left to right, in units. */
const WIDE = TRAY.half.x * 2 + 0.85;
/** The camera looks at this height, from as low as somebody who admires a bonsai. */
const LOOKS = { at: 0.8, polar: 1.4, distance: 7 };
const SAVED = { gap: 24, label: 62, paper: "#f1eadc", ink: "#5d5b4f" };

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  foot: THREE.Vector3;
  shade: { update(): void };
  /** The side that the player looks from, in radians. That is the front of their tree. */
  from(): number;
  /** What is not in the pictures. */
  hides(): readonly THREE.Object3D[];
  /** Another moment should be shown large, or today again. */
  look(): void;
}

interface Picture {
  moment: Moment;
  label: string;
  canvas: HTMLCanvasElement;
  button: HTMLButtonElement;
}

/** The tree as it was each time the player worked on it, as a row of small pictures that can be saved as one. */
export function createStory({ renderer, scene, foot, shade, from, hides, look }: Options) {
  const panel = document.querySelector<HTMLElement>("#story")!;
  const row = document.querySelector<HTMLElement>("#moments")!;
  const save = document.querySelector<HTMLButtonElement>("#keep")!;
  const opener = document.querySelector<HTMLButtonElement>("#tell")!;
  const lens = THREE.MathUtils.radToDeg(2 * Math.atan(WIDE / 2 / LOOKS.distance));
  const camera = new THREE.PerspectiveCamera(lens, 1, 0.1, 60);
  let told: Bonsai | undefined;
  let pictures: Picture[] = [];
  /** How many of them are drawn. */
  let drawn = 0;
  let tree: TreeView | undefined;
  let looksAt: Moment | undefined;

  const choose = (moment: Moment | undefined) => {
    looksAt = moment;
    for (const picture of pictures) picture.button.setAttribute("aria-pressed", String(picture.moment === moment));
    look();
  };

  const clear = () => {
    if (tree) scene.remove(tree.group);
    tree?.dispose();
    tree = undefined;
  };

  const draw = ({ moment, canvas }: Picture) => {
    if (!told) return;
    tree ??= createTreeView(told.seed, foot);
    tree.show(told.deeds.slice(0, moment.deeds), moment.age);
    const hidden = hides().filter(({ visible }) => visible);
    for (const one of hidden) one.visible = false;
    scene.add(tree.group);
    shade.update();
    const screen = renderer.domElement;
    const size = Math.min(PIXELS, screen.width, screen.height);
    const ratio = renderer.getPixelRatio();
    renderer.setViewport(0, 0, size / ratio, size / ratio);
    renderer.render(scene, camera);
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(screen, 0, screen.height - size, size, size, 0, 0, size, size);
    renderer.setViewport(0, 0, screen.width / ratio, screen.height / ratio);
    scene.remove(tree.group);
    for (const one of hidden) one.visible = true;
  };

  save.addEventListener("click", () => {
    const { gap, label, paper, ink } = SAVED;
    const size = pictures[0]!.canvas.width;
    const across = pictures.length > MOST / 2 ? Math.ceil(pictures.length / 2) : pictures.length;
    const all = document.createElement("canvas");
    all.width = across * (size + gap) + gap;
    all.height = Math.ceil(pictures.length / across) * (size + label) + gap;
    const context = all.getContext("2d")!;
    context.fillStyle = paper;
    context.fillRect(0, 0, all.width, all.height);
    context.fillStyle = ink;
    context.font = `${Math.round(size / 18)}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    pictures.forEach(({ canvas, label: text }, i) => {
      const [x, y] = [gap + (i % across) * (size + gap), gap + Math.floor(i / across) * (size + label)];
      context.drawImage(canvas, x, y);
      context.fillText(text, x + size / 2, y + size + (label - gap / 2) / 2);
    });
    all.toBlob((blob) => blob && download("my-bonsai.png", blob));
  });

  return {
    get open() {
      return !panel.hidden;
    },
    /** The moment that is shown large, if it is not today. */
    get looksAt() {
      return looksAt;
    },
    /** Opens the row. The pictures come one after the other. */
    tell(bonsai: Bonsai) {
      told = bonsai;
      drawn = 0;
      camera.position.setFromSphericalCoords(LOOKS.distance, LOOKS.polar, from()).y += LOOKS.at;
      camera.lookAt(0, LOOKS.at, 0);
      const moments = momentsOf(bonsai, MOST);
      let before = "";
      pictures = moments.map((moment, i) => {
        const day = `Day ${dayOf(moment.age, bonsai.since)}`;
        const label = i === 0 ? "As it came" : moment.deeds === bonsai.deeds.length && i === moments.length - 1 ? "Today" : day === before ? "Later" : day;
        if (i > 0) before = day;
        const button = document.createElement("button");
        button.type = "button";
        const canvas = document.createElement("canvas");
        const picture = { moment, label, canvas, button };
        button.append(canvas, label);
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => choose(label === "Today" || looksAt === moment ? undefined : moment));
        return picture;
      });
      row.replaceChildren(...pictures.map(({ button }) => button));
      save.disabled = true;
      panel.hidden = false;
      row.scrollLeft = 0;
      pictures[0]!.button.focus({ preventScroll: true });
    },
    /** Shows today again. */
    leave: () => choose(undefined),
    close() {
      if (panel.hidden) return;
      panel.hidden = true;
      told = undefined;
      pictures = [];
      row.replaceChildren();
      clear();
      choose(undefined);
      opener.focus({ preventScroll: true });
    },
    /** Draws the next picture, and returns whether it did. */
    step(): boolean {
      const next = pictures[drawn];
      if (!next) return false;
      draw(next);
      drawn++;
      if (drawn < pictures.length) return true;
      clear();
      save.disabled = false;
      shade.update();
      return true;
    },
  };
}
