import * as THREE from "three";
import type { Bonsai } from "../sim/bonsai/keep";
import { TRAY } from "../sim/bonsai/tray";
import { createTreeView, type TreeView } from "./treeView";

/** A picture is square, and has this many pixels each way unless the window has fewer. */
const PIXELS = 480;
/** What a picture shows from left to right, in units. */
const WIDE = TRAY.half.x * 2 + 0.9;
/** The camera looks at this height, from as low as somebody who admires a bonsai. */
const LOOKS = { at: 0.8, polar: 1.4, distance: 7 };

export type Shown = Pick<Bonsai, "seed" | "deeds" | "age">;

interface Picture {
  shows: Shown;
  canvas: HTMLCanvasElement;
}

interface Options {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  foot: THREE.Vector3;
  shade: { update(): void };
  /** The side that the player looks from, in radians. That is the front of their tree. */
  from(): number;
  /** What is not in the pictures. */
  hides(): readonly THREE.Object3D[];
}

export type Pictures = ReturnType<typeof createPictures>;

/** Takes small pictures of trees in the tray, one in each frame. It borrows the canvas, so that has to be drawn again after. */
export function createPictures({ renderer, scene, foot, shade, from, hides }: Options) {
  const lens = THREE.MathUtils.radToDeg(2 * Math.atan(WIDE / 2 / LOOKS.distance));
  const camera = new THREE.PerspectiveCamera(lens, 1, 0.1, 60);
  camera.userData.wide = 1;
  let wanted: Picture[] = [];
  let finished: (() => void) | undefined;
  let tree: { seed: number; view: TreeView } | undefined;

  const clear = () => {
    tree?.view.dispose();
    tree = undefined;
  };

  const draw = ({ shows: { seed, deeds, age }, canvas }: Picture) => {
    if (tree?.seed !== seed) {
      clear();
      tree = { seed, view: createTreeView(seed, foot) };
    }
    const { view } = tree!;
    view.show(deeds, age);
    const hidden = hides().filter(({ visible }) => visible);
    for (const one of hidden) one.visible = false;
    scene.add(view.group);
    shade.update();
    const screen = renderer.domElement;
    const size = Math.min(PIXELS, screen.width, screen.height);
    const ratio = renderer.getPixelRatio();
    renderer.setViewport(0, 0, size / ratio, size / ratio);
    renderer.render(scene, camera);
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(screen, 0, screen.height - size, size, size, 0, 0, size, size);
    renderer.setViewport(0, 0, screen.width / ratio, screen.height / ratio);
    scene.remove(view.group);
    for (const one of hidden) one.visible = true;
  };

  return {
    take(pictures: readonly Picture[], done?: () => void) {
      wanted = [...pictures];
      finished = done;
      camera.position.setFromSphericalCoords(LOOKS.distance, LOOKS.polar, from()).y += LOOKS.at;
      camera.lookAt(0, LOOKS.at, 0);
    },
    stop() {
      wanted = [];
      finished = undefined;
      clear();
    },
    /** Takes the next one, and returns whether it did. */
    step(): boolean {
      const next = wanted.shift();
      if (!next) return false;
      draw(next);
      if (wanted.length > 0) return true;
      clear();
      shade.update();
      finished?.();
      finished = undefined;
      return true;
    },
  };
}

/** A small picture with words below it, that can be chosen. */
export function pictureButton(title: string, more: string, choose: () => void): { button: HTMLButtonElement; canvas: HTMLCanvasElement } {
  const button = document.createElement("button");
  button.type = "button";
  const canvas = document.createElement("canvas");
  const small = document.createElement("small");
  small.textContent = more;
  button.append(canvas, title, small);
  button.addEventListener("click", choose);
  return { button, canvas };
}
