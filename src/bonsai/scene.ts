import * as THREE from "three";
import { atHour } from "../render/daylight";
import { setMoonlight } from "../render/moonlight";
import type { Landscape } from "../landscape";
import { atSeason } from "../render/seasons";
import { createSoilView, type SoilView } from "../render/soil";
import { createShade } from "../render/shade";
import { createStage } from "../render/stage";
import { createTable, type Table } from "../render/table";
import { ItemsView } from "../render/items";
import { dressItems } from "../render/shape";
import type { PotName } from "../sim/bonsai/pots";
import { TRAY, TRAYS } from "../sim/bonsai/tray";
import { MATURE_MS } from "../sim/growth";
import { groundHeight, type Ground } from "../sim/ground";
import { isPlant, nextItem, placeItem } from "../sim/items";
import { createJar } from "../sim/state";
import { layTerrain } from "../sim/terrain";
import { pullIn } from "../sim/vessel";
import { createPot } from "./pot";

/** The light and the ground of the tray. It is written as a landscape, because that is what everything here can read. */
const LOOK: Landscape = {
  label: "Bonsai tray",
  group: "Meadows and gardens",
  feel: "Quiet and bare",
  terrain: [
    { kind: "level", height: -0.213 },
    { kind: "mound", x: -0.1, z: -0.03, height: 0.13, width: 0.5 },
    { kind: "rough", height: 0.008, size: 0.3 },
  ],
  backdrop: { top: "#c3cfcc", bottom: "#f1e2cb" },
  // Early, with the sun still in the haze behind the tree.
  sky: { moon: { x: 0.1, y: 0.84, size: 0.17, color: "#fbeed4", halo: 0.35 }, horizon: { shape: "hills", color: "#a9b5ab", height: 0.2, shows: 0.5, from: 0.36 } },
  light: { color: "#ffedd2", strength: 3.1, from: [3.4, 6.2, 3.2] },
  fill: 0.62,
  tint: { sky: "#e4ecec", ground: "#8c9a62", strength: 0.45 },
  ground: {
    color: "#4a3a2e",
    crumbs: "#8b7a66",
    crumbsShow: 0.5,
    patches: [
      { color: "#5a6e30", amount: 0.93, size: 0.4, fuzzy: true },
      { color: "#7d8b41", amount: 0.4, size: 0.24, fuzzy: true },
    ],
  },
  seasons: "woodland",
  first: [],
  sample: [],
};

export const STONE = "rock-craggy-tall";
/** What lies around the tree, where in the tray and how large. */
const AROUND: readonly (readonly [kind: string, x: number, z: number, scale: number])[] = [
  ["rock", 0.32, -0.12, 0.42],
  ["moss", 0.1, 0.23, 0.4],
  ["moss", -0.38, 0.13, 0.4],
  ["moss", 0.38, 0.1, 0.36],
];
/** How far from the middle anything casts a shadow. */
const SHADED = 2.6;
/** At this hour the light is as it was made. */
const NOON = 12;
/** Where the tree stands. */
const FOOT = { x: -0.08, z: -0.03 };

/** One pot with all that lies in it and what it stands on. */
interface Potted {
  /** The pot with the stand under it. */
  object: THREE.Object3D;
  parts: readonly THREE.Object3D[];
  foot: THREE.Vector3;
  ground: Ground;
  soil: SoilView;
  table: Table;
  dispose(): void;
}
function fill(name: PotName): Potted {
  const vessel = TRAYS[name];
  const state = createJar(7, 0, "forest", layTerrain(7, LOOK.terrain, vessel));
  for (const [kind, x, z, scale] of AROUND) {
    // In a smaller pot, they move in from the edge.
    const [inX, inZ] = pullIn(vessel, x, z, vessel.innerRadius - Math.min(0.07, vessel.innerRadius));
    const item = nextItem(state, kind, { x: inX, z: inZ, scale }, kind === "rock" ? [STONE] : []);
    if (isPlant(kind)) item.age = MATURE_MS;
    placeItem(state, item);
  }
  const soil = createSoilView(state.soil);
  soil.dress(LOOK);
  const items = new ItemsView(state);
  for (let i = 0; i < 200 && items.step(state.soil, 0.05); i++);
  const object = createPot(name);
  const table = createTable(vessel);
  return {
    object,
    parts: [soil.mesh, items.group, object],
    foot: new THREE.Vector3(FOOT.x, groundHeight(items.lying.tops, FOOT.x, FOOT.z), FOOT.z),
    ground: items.lying.tops,
    soil,
    table,
    dispose() {
      for (const part of [items.group, object, table.mesh]) part.traverse((one) => void (one instanceof THREE.Mesh && (one.geometry as THREE.BufferGeometry).dispose()));
      table.mesh.material.dispose();
      soil.dispose();
    },
  };
}

/** A pot with its moss and a stone, which has to be loaded, and the light on it. It has no glass, and otherwise all of it is what a jar is made of. The other pots are filled when somebody wants to see them. */
export function createTrayScene(renderer: THREE.WebGLRenderer) {
  const stage = createStage(renderer);
  const { scene, dress } = stage;
  // The tray needs less of the table in its shadow than a jar, so the shadows of the leaves can be finer.
  scene.traverse((light) => {
    if (!(light instanceof THREE.DirectionalLight) || !light.castShadow) return;
    const { camera } = light.shadow;
    [camera.left, camera.right, camera.bottom, camera.top] = [-SHADED, SHADED, -SHADED, SHADED];
    camera.updateProjectionMatrix();
    light.shadow.normalBias = 0.035;
  });
  dress(LOOK);
  dressItems(LOOK, TRAY);
  const [, table] = stage.around as [THREE.Object3D, THREE.Object3D];
  const ways = new THREE.Group();
  scene.add(ways);
  const filled = new Map<PotName, Potted>();
  let pot: PotName = "blue";
  let now: Potted;
  /** The light as it was last asked for. */
  let day = atHour(LOOK, NOON);
  const light = () => {
    now.soil.dress(day.look);
    now.table.dress(day.look, day.shade.color, 0);
  };
  const stand = (name: PotName): void => {
    if (filled.get(name) === now && now) return;
    if (now) {
      scene.remove(...now.parts);
      ways.remove(now.table.mesh);
    }
    pot = name;
    now = filled.get(name) ?? fill(name);
    filled.set(name, now);
    scene.add(...now.parts);
    ways.add(now.table.mesh);
    table.position.y = -TRAYS[name].base! - 0.005;
    light();
  };
  stand(pot);
  const shade = createShade(renderer, scene, TRAY);
  return {
    scene,
    /** Puts another pot there. A tree has to be drawn anew for it, because its foot and what lies around it may be elsewhere. */
    stand,
    get pot(): PotName {
      return pot;
    },
    get foot(): THREE.Vector3 {
      return now.foot;
    },
    /** What the moss and the stone are, for whatever lies on them. */
    get ground(): Ground {
      return now.ground;
    },
    /** The pot, with the stand under it. */
    get object(): THREE.Object3D {
      return now.object;
    },
    /** What is behind all of it, which can be left out. */
    around: [...stage.around, ways],
    shade,
    /** Puts the tray in the light of a time of the year, from 0 for spring to 4, and of an hour, and says how it looks now. Quick enough for every picture. */
    turn(year: number, hour = NOON): Landscape {
      day = atHour(atSeason(LOOK, year), hour);
      stage.light(day);
      setMoonlight(day.night);
      dressItems(day.look, TRAY);
      light();
      return day.look;
    },
    /** Frees what it keeps on the graphics card. */
    dispose(): void {
      for (const one of filled.values()) one.dispose();
      shade.dispose();
      stage.dispose();
    },
  };
}
