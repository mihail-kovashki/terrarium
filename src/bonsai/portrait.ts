import * as THREE from "three";
import { createCutout } from "../render/cutout";
import { AWAY } from "../render/portrait";
import { loadModels } from "../render/shape";
import { keepShade } from "../render/shade";
import type { Bonsai } from "../sim/bonsai/keep";
import { potOf } from "../sim/bonsai/pots";
import { TRAY } from "../sim/bonsai/tray";
import { createTrayScene, STONE } from "./scene";
import { yearOf } from "./season";
import { createTreeView } from "./treeView";

/** Room around the tree and its tray, in units. Below, the front edge of the stand still has to fit. */
const ROOM = { side: 0.08, above: 0.12, below: 0.1 };
/** How far leaves reach beyond the wood that carries them. */
const LEAVES = 0.1;
/** Nearly from the side, as the jars beside it are seen. */
const POLAR = 1.42;

/** Draws trees in their trays as jars are drawn for the shelf, at the same scale and with nothing behind them. */
export async function createTreePortraits(renderer: THREE.WebGLRenderer) {
  await loadModels([STONE]);
  const giveBack = keepShade();
  const stage = createTrayScene(renderer);
  for (const part of stage.around) part.visible = false;
  const cutout = createCutout(renderer);
  const camera = new THREE.PerspectiveCamera(1, 1, 2, 40);
  giveBack();

  return {
    /** Dresses what jars share, so the game has to be dressed again afterwards. */
    async draw(bonsai: Bonsai, wanted: () => boolean, scale: number, hour?: number): Promise<HTMLCanvasElement | undefined> {
      const { scene, shade } = stage;
      const { azimuth } = TRAY.view;
      const year = yearOf(bonsai);
      stage.stand(potOf(bonsai.deeds));
      const tree = createTreeView(bonsai, stage);
      const clear = () => {
        scene.remove(tree.group);
        tree.dispose();
      };
      tree.year = year;
      tree.show(bonsai.deeds, bonsai.age);
      scene.add(tree.group);

      // Its foot stays in the middle, as that is where it stands.
      const { min, max } = new THREE.Box3().setFromObject(stage.object);
      const [right, back] = [Math.cos(azimuth), Math.sin(azimuth)];
      let across = max.x * right + max.z * back;
      let top = max.y;
      for (const { path } of tree.limbs) {
        for (const [x, y, z] of path) {
          across = Math.max(across, Math.abs((x + stage.foot.x) * right - (z + stage.foot.z) * back) + LEAVES);
          top = Math.max(top, y + stage.foot.y + LEAVES);
        }
      }
      const [low, high] = [min.y - ROOM.below, top + ROOM.above];
      const [width, height] = [2 * (across + ROOM.side), high - low].map((long) => Math.round(long * scale)) as [number, number];
      const middle = new THREE.Vector3(0, (low + high) / 2, 0);
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((high - low) / 2 / AWAY));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      camera.position.setFromSphericalCoords(AWAY, POLAR, azimuth).add(middle);
      camera.lookAt(middle);

      stage.turn(year, hour);
      await cutout.prepare(scene, camera, wanted);
      if (!wanted()) return void clear();
      // Another picture may have dressed what they share while the shaders were prepared.
      stage.turn(year, hour);
      const giveBack = keepShade();
      shade.update();
      const picture = cutout.take(scene, camera, width, height, wanted);
      giveBack();
      clear();
      return picture;
    },
    rest(): void {
      cutout.rest();
      stage.dispose();
    },
  };
}
