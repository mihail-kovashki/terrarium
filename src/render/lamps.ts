import * as THREE from "three";
import type { Landscape } from "../landscape";
import type { JarState } from "../sim/state";

type Place = readonly [x: number, y: number, z: number];
/** Something that shines: a flame, a paper lantern, or a square or round window that looks towards `turn`. */
interface Shine {
  shape: "flame" | "paper" | "square" | "round";
  at: Place;
  /** For a paper lantern, half of its width and height. */
  size?: readonly [wide: number, high: number];
  turn?: number;
  /** The colour of its paper. */
  paper?: string;
  /** Lies just in front of a painted pane, which shows through it with whatever stands behind the glass. */
  pane?: boolean;
}
/** A tongue of fire, as it is painted on the model: where it stands, how high and wide it is, and how far and which way it curls. */
type Tongue = readonly [x: number, z: number, high: number, wide: number, curl: number, heading: number];
/** The fires, whose flames glow of themselves in the dark. They stand this high in the ashes. */
const EMBERS = 0.04;
const FIRES: ReadonlyMap<string, readonly Tongue[]> = new Map([
  [
    "ornament-campfire-burning",
    [[0, -0.004, 0.176, 0.04, 0.02, 15], [-0.04, 0.012, 0.118, 0.028, 0.015, 200], [0.04, 0.014, 0.128, 0.029, 0.016, -25], [0.01, -0.042, 0.11, 0.026, 0.013, 80], [0.004, 0.044, 0.08, 0.023, 0.01, 250]],
  ],
  [
    "ornament-campfire-kettle",
    [[0.002, 0, 0.108, 0.036, 0.013, 30], [-0.042, 0.01, 0.088, 0.026, 0.012, 190], [0.04, 0.016, 0.08, 0.025, 0.011, -20], [0.006, -0.04, 0.076, 0.024, 0.01, 90], [0.002, 0.042, 0.058, 0.021, 0.008, 240]],
  ],
]);

/** A paper lantern on a string, a little larger than it is modelled so that its glow lies around it. */
const paper = (x: number, y: number, wide: number, high: number, colour: string): Shine => ({ shape: "paper", at: [x, y, 0], size: [wide + 0.002, high + 0.002], paper: colour });
/** A candle small enough for an acorn cup. */
const candle = (x: number, y: number, z = 0): Shine => ({ shape: "flame", at: [x, y, z], size: [0.32, 0.5] });

/** What shines in each model that has a light, and from where it lights up its surroundings. All from the foot of the model. */
const LIT: ReadonlyMap<string, { shines: readonly Shine[]; from: Place; strength: number }> = new Map([
  ["ornament-lantern-tall", { shines: [{ shape: "flame", at: [0, 0.342, 0] }], from: [0, 0.342, 0], strength: 0.6 }],
  ["ornament-lantern-snow", { shines: [{ shape: "flame", at: [0, 0.19, 0] }], from: [0, 0.19, 0], strength: 0.6 }],
  [
    "ornament-cottage-thatched",
    {
      // Its walls lean, so a flat shine would stand out from the panes. The lamp in front lights up what is painted on them.
      shines: [],
      // A little way out of the window, so that the wall around it doesn't get it all.
      from: [0.12, 0.13, 0.26],
      strength: 0.32,
    },
  ],
  [
    "ornament-lighthouse-standing",
    {
      // The panes of its lamp room, between eight bars.
      shines: Array.from({ length: 8 }, (_, i): Shine => {
        const turn = (i / 8) * 2 * Math.PI;
        return { shape: "square", at: [0.013 + Math.sin(turn) * 0.0432, 0.725, Math.cos(turn) * 0.0432], size: [0.0245, 0.072], turn };
      }),
      from: [0.013, 0.725, 0],
      strength: 1,
    },
  ],
  [
    "ornament-cottage-stump",
    { shines: [{ shape: "round", at: [0.1225, 0.198, 0.1103], size: [0.046, 0.046], turn: 0.838, pane: true }], from: [0.22, 0.17, 0.2], strength: 0.32 },
  ],
  [
    "ornament-windmill-stone",
    { shines: [{ shape: "square", at: [0, 0.215, 0.1135], size: [0.036, 0.04] }], from: [0.03, 0.2, 0.25], strength: 0.32 },
  ],
  ["ornament-door-round", { shines: [{ shape: "round", at: [0.102, 0.142, 0.12], size: [0.045, 0.045], pane: true }], from: [0.13, 0.13, 0.24], strength: 0.32 }],
  [
    "ornament-lights-posts",
    {
      shines: [
        paper(-0.268, 0.389, 0.031, 0.025, "#ffb84d"),
        paper(-0.163, 0.372, 0.037, 0.031, "#ffe2a6"),
        paper(-0.052, 0.372, 0.03, 0.025, "#ff9f86"),
        paper(0.051, 0.367, 0.036, 0.029, "#cfe08a"),
        paper(0.158, 0.375, 0.032, 0.027, "#ffe2a6"),
        paper(0.264, 0.384, 0.036, 0.029, "#ff9f86"),
      ],
      from: [0, 0.33, 0.06],
      strength: 0.75,
    },
  ],
  [
    "ornament-lights-jars",
    {
      shines: [
        paper(-0.073, 0.352, 0.028, 0.02, "#ffd48a"),
        paper(0.061, 0.384, 0.025, 0.017, "#ffd48a"),
        paper(0.179, 0.285, 0.026, 0.019, "#ffd48a"),
        candle(-0.003, 0.369, -0.001),
        candle(0.127, 0.422, 0.003),
      ],
      from: [0.06, 0.3, 0.1],
      strength: 0.6,
    },
  ],
  ["ornament-hedgehog-lantern", { shines: [], from: [0.15, 0.16, 0.14], strength: 0.35 }],
  ["ornament-campfire-burning", { shines: [], from: [0, 0.24, 0.02], strength: 0.8 }],
  ["ornament-campfire-kettle", { shines: [], from: [0.03, 0.13, 0.1], strength: 0.7 }],
]);
/** Plants that light up what stands around them, with the colour of their light and how high it sits. */
const GLOWING: ReadonlyMap<string, { color: THREE.Color; height: number; strength: number }> = new Map([
  ["glowcap", { color: new THREE.Color("#6fe6dc"), height: 0.3, strength: 0.42 }],
]);
/** More would cost time for every point on the screen. Any further ones still show their flame. */
const LIGHTS = 3;

/**
 * A lamp that is out gives no light, but three.js would work out its shine all the same, at every point of
 * everything in the jar. The lights have to stay there, so each point asks first whether this one is lit and near.
 */
const SHINES = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  /pointLight = pointLights\[ i \];[\s\S]*?RE_Direct\([^;]*;/,
  (light) => `pointLight = pointLights[ i ];
    if ( pointLight.color != vec3( 0.0 ) ) {
      ${light.replace("pointLight = pointLights[ i ];", "").replace(SHINES, `if ( directLight.visible ) { ${SHINES} }`)}
    }`,
);
/** How much of a night it is when every lamp is lit. That is before the moon has come. */
const LIT_BY = 0.5;
const FLAME = new THREE.Color("#ffb65c");
const UP = new THREE.Vector3(0, 1, 0);

export interface Lamps {
  group: THREE.Group;
  /** What lights up its surroundings. Those that are out have no strength. */
  lights: readonly THREE.PointLight[];
  /** They come on as it gets dark. `night` is from 0 by day to 1 at night, for a bright landscape whose nights are not very dark. */
  dress(look: Pick<Landscape, "fill">, night?: number): void;
  /** Keeps the light in the lamps as they are moved about. */
  follow(items: THREE.Group, state: Pick<JarState, "items">): void;
}

const [ROOT, HEART, TIP] = ["#ffd98a", "#ffae45", "#f07a2a"].map((colour) => new THREE.Color(colour)) as [THREE.Color, THREE.Color, THREE.Color];

/** Flames just around the painted ones, pale at the root and red at the tip. */
function fireShape(tongues: readonly Tongue[]): THREE.BufferGeometry {
  const [rings, sides] = [12, 12];
  const [positions, colours, indices]: [number[], number[], number[]] = [[], [], []];
  const colour = new THREE.Color();
  for (const [x, z, high, wide, curl, heading] of tongues) {
    const first = positions.length / 3;
    const [cos, sin] = [Math.cos((heading * Math.PI) / 180), Math.sin((heading * Math.PI) / 180)];
    for (let ring = 0; ring <= rings; ring++) {
      const up = ring / rings;
      const sway = curl * (Math.sin(up * 4.4 - 0.5) + 0.48) * up;
      const radius = wide * (0.62 + 1.55 * up) * (1 - up) ** 1.05 * 1.12 + 0.0055 * (1 - up ** 5);
      if (up < 0.45) colour.lerpColors(ROOT, HEART, up / 0.45);
      else colour.lerpColors(HEART, TIP, (up - 0.45) / 0.55);
      for (let side = 0; side < sides; side++) {
        const angle = (side / sides) * 2 * Math.PI;
        positions.push(x + cos * sway + Math.cos(angle) * radius, EMBERS + up * high, z - sin * sway + Math.sin(angle) * radius);
        colours.push(colour.r, colour.g, colour.b);
        if (ring === rings) continue;
        const [a, b] = [first + ring * sides + side, first + ring * sides + ((side + 1) % sides)];
        indices.push(a, a + sides, b, b, a + sides, b + sides);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  shape.setIndex(indices);
  return shape;
}

/** The light of lanterns, windows and glowing plants. The lights are always there, because adding one later makes every material start again. */
export function createLamps(): Lamps {
  const group = new THREE.Group();
  const lights = Array.from({ length: LIGHTS }, () => {
    const light = new THREE.PointLight(FLAME, 0, 1.9, 1.7);
    group.add(light);
    return light;
  });
  const shines: THREE.Mesh[] = [];
  const sideways = new THREE.Quaternion();
  const across = new THREE.Vector3();
  const shapes = {
    flame: new THREE.SphereGeometry(0.026, 12, 8).scale(1, 1.25, 1),
    paper: new THREE.SphereGeometry(1, 20, 12),
    square: new THREE.PlaneGeometry(),
    round: new THREE.CircleGeometry(0.5, 20),
  };
  const material = new THREE.MeshBasicMaterial({ color: FLAME, toneMapped: false });
  const glass = new THREE.MeshBasicMaterial({ color: FLAME, toneMapped: false, transparent: true, depthWrite: false });
  const burning = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true });
  const fires = new Map<string, THREE.BufferGeometry>();
  const papers = new Map<string, THREE.MeshBasicMaterial>();
  /** Lit paper lets its folds show through. */
  const lantern = (colour: string) => {
    const known = papers.get(colour) ?? new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, transparent: true });
    known.opacity = 0.72 * dark;
    papers.set(colour, known);
    return known;
  };
  let dark = 0;

  return {
    group,
    lights,
    dress({ fill }, night = 0) {
      dark = Math.max(1 - THREE.MathUtils.smoothstep(fill, 0.25, 0.6), THREE.MathUtils.smoothstep(night, 0, LIT_BY));
      material.color.copy(FLAME).multiplyScalar(0.35 + 0.65 * dark);
      burning.opacity = dark;
      glass.opacity = 0.36 * dark;
      for (const colour of papers.keys()) lantern(colour);
    },
    follow(items, state) {
      const lit = new Map<number, string>();
      for (const { id, model } of state.items) if (model !== null && LIT.has(model)) lit.set(id, model);
      let used = 0;
      let shining = 0;
      for (const mesh of lit.size > 0 ? items.children : []) {
        const lamp = LIT.get(lit.get(mesh.userData.id as number) ?? "");
        // Where everybody has gone to bed, the lamp is out.
        if (!lamp || mesh.userData.asleep) continue;
        for (const { shape, at, size = [1, 1], turn = 0, paper: colour, pane } of lamp.shines) {
          const shine = (shines[shining++] ??= new THREE.Mesh(shapes[shape], material));
          group.add(shine);
          shine.geometry = shapes[shape];
          shine.material = colour ? lantern(colour) : pane ? glass : material;
          // By day a window is only glass.
          shine.visible = shape === "flame" || dark > 0;
          shine.position.set(...at).applyMatrix4(mesh.matrixWorld);
          shine.quaternion.copy(mesh.quaternion).multiply(sideways.setFromAxisAngle(UP, turn));
          shine.scale.copy(mesh.scale).multiply(across.set(size[0], size[1], shape === "square" || shape === "round" ? 1 : size[0]));
        }
        const model = lit.get(mesh.userData.id as number)!;
        const tongues = FIRES.get(model);
        if (tongues) {
          if (!fires.has(model)) fires.set(model, fireShape(tongues));
          const fire = (shines[shining++] ??= new THREE.Mesh());
          group.add(fire);
          fire.geometry = fires.get(model)!;
          fire.material = burning;
          fire.visible = dark > 0;
          fire.position.copy(mesh.position);
          fire.quaternion.copy(mesh.quaternion);
          fire.scale.copy(mesh.scale);
        }
        const light = lights[used++];
        if (!light) continue;
        light.color.copy(FLAME);
        light.position.set(...lamp.from).applyMatrix4(mesh.matrixWorld);
        light.intensity = lamp.strength * dark * mesh.scale.y;
      }
      for (let i = shining; i < shines.length; i++) shines[i]!.visible = false;
      // Lanterns and windows come first. The biggest of the glowing plants get what is left.
      const glowing = state.items.filter(({ kind }) => GLOWING.has(kind)).sort((a, b) => b.scale - a.scale);
      for (const { id, kind, scale } of used < LIGHTS ? glowing.slice(0, LIGHTS - used) : []) {
        const mesh = items.children.find((child) => child.userData.id === id);
        if (!mesh) continue;
        const { color, height, strength } = GLOWING.get(kind)!;
        const light = lights[used++]!;
        light.color.copy(color);
        light.position.copy(mesh.position).y += height * scale;
        light.intensity = strength * dark * scale;
      }
      for (let i = used; i < lights.length; i++) lights[i]!.intensity = 0;
    },
  };
}
