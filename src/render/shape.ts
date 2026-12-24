import * as THREE from "three";
import { waterLook, type Landscape } from "../landscape";
import { RIPPLES_OF_LIGHT } from "./groundShader";
import { addModel } from "../sim/shapes";
import { addFlutter, clothOf } from "./flutter";
import { addTurning, axisOf, motionOf, turningShadow, type Turning } from "./turning";
import { leanly, when } from "./lean";
import { shadeFoot } from "./shade";
import type { InSeason } from "./seasons";
import type { Shape } from "../sim/shapes/shape";
import type { Vessel } from "../sim/vessel";
import { SHADER_NOISE } from "./noise";
import { modelLoader, unpacked } from "./packed";

export function shapeGeometry(shape: Shape): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  setShape(geometry, shape);
  return geometry;
}

/** Gives a geometry a new shape, reusing its memory on the graphics card when the size allows. */
export function setShape(geometry: THREE.BufferGeometry, shape: Shape): void {
  const { positions, normals, colors, indices, glow } = shape;
  const old = geometry.getAttribute("position");
  if (old?.array.length === positions.length && geometry.index?.count === indices.length) {
    for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colors })) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.array.set(values);
      attribute.needsUpdate = true;
    }
    const glows = geometry.getAttribute("glow") as THREE.BufferAttribute | undefined;
    if (glow && glows) {
      glows.array.set(glow);
      glows.needsUpdate = true;
    }
    if (!sameValues(geometry.index.array, indices)) {
      geometry.index.array.set(indices);
      geometry.index.needsUpdate = true;
    }
  } else {
    geometry.dispose();
    // Copies, because the attribute's array is written to above.
    geometry.setAttribute("position", new THREE.BufferAttribute(positions.slice(), 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals.slice(), 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors.slice(), 3));
    if (shape.uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(shape.uvs, 2));
    if (shape.sways) geometry.setAttribute("sways", new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(shape.sways), 1));
    if (shape.turns) geometry.setAttribute("turns", new THREE.BufferAttribute(new Uint8Array(positions.length / 3).fill(TURNS[shape.turns]), 1));
    if (shape.hangs) geometry.setAttribute("hangs", new THREE.BufferAttribute(shape.hangs, 1));
    if (shape.turning) geometry.setAttribute("turning", new THREE.BufferAttribute(shape.turning, 1));
    if (glow) geometry.setAttribute("glow", new THREE.BufferAttribute(glow.slice(), 1));
    if (shape.drapes) geometry.setAttribute("moss", new THREE.BufferAttribute(new Float32Array(positions.length / 3).fill(CUSHION), 1));
    geometry.setIndex(new THREE.BufferAttribute(indices.slice(), 1));
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

/** The value of `moss` for a cushion that is moss itself. It keeps its own colours and only gets the fine look. */
const CUSHION = -1;
/** How the shader knows them. Without the attribute it reads 0, which never changes. */
const TURNS = { evergreen: 1, gold: 2, russet: 3, crimson: 4, withers: 5, blossoms: 6 } as const;

const sameValues = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** What has settled on everything in the jar, shared by every material. */
const dusting = {
  dustColor: { value: new THREE.Color() }, dust: { value: 0 }, daylight: { value: 1 },
  /** The height of the water, and how much light ripples below it. */
  underWater: { value: new THREE.Vector2() },
  /** Whether everything is folded from paper. */
  folded: { value: 0 },
};

/** What the season does to leaves: how fresh, how far turned, how quiet and how deep they are. */
const season = { value: new THREE.Vector4() };

/** Beads of water on leaves, wood and stones. */
const MOST_WET = 8;
const wetness = {
  /** 0 for none, 1 for dew, 2 when places were sprayed too, and then how much dew lies on everything. */
  wet: { value: new THREE.Vector2() },
  /** Places that were sprayed, and how wet they still are. */
  wetPlaces: { value: Array.from({ length: MOST_WET }, () => new THREE.Vector4()) },
  wetLight: dusting.daylight,
};
/** In seconds until about a third is left. */
const LEAVES_DRY = 80;

/** Wets what stands around a place. Beside one that is wet already, that one grows wetter. */
export function wetItems({ x, y, z }: THREE.Vector3, amount: number): void {
  const places = wetness.wetPlaces.value;
  const near = places.find((place) => place.w > 0 && Math.hypot(place.x - x, place.y - y, place.z - z) < 0.14);
  if (near) near.w = Math.min(near.w + amount, 1);
  // The driest makes room.
  else places.reduce((least, place) => (place.w < least.w ? place : least)).set(x, y, z, Math.min(amount, 1));
  wetness.wet.value.x = 2;
}

/** Lets the leaves dry, and says how much dew lies on them by itself. Returns whether any sprayed place is still wet. */
export function dryItems(seconds: number, dew: number): boolean {
  let any = false;
  for (const place of wetness.wetPlaces.value) {
    place.w = Math.max(place.w * Math.exp(-seconds / LEAVES_DRY) - seconds * 0.002, 0);
    any ||= place.w > 0;
  }
  wetness.wet.value.set(any ? 2 : dew > 0 ? 1 : 0, dew);
  return any;
}

const BEADS = /* glsl */ `
#if WET > 0
        if (wet.x > 0.0 && vPlace.y > underWater.x) {
          float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          float damp = wet.y * smoothstep(0.0, 0.8, up);
          // Most mornings nothing was sprayed, and plants cover each other many times over.
          if (wet.x > 1.0) for (int i = 0; i < ${MOST_WET}; i++) damp = max(damp, wetPlaces[i].w * smoothstep(0.42, 0.1, distance(vPlace, wetPlaces[i].xyz)));
          if (damp > 0.01) {
            // They stay on their leaf as it moves, so they are placed on the plant and not in the jar.
            vec3 cell = floor(vOwn * 27.0);
            vec3 own = vec3(hash3(cell), hash3(cell + 7.3), hash3(cell + 15.1));
            float size = (0.16 + 0.2 * own.x) * smoothstep(0.0, 0.25, damp * 1.1 - own.y);
            vec3 from = (fract(vOwn * 27.0) - 0.5 - (own - 0.5) * 0.3) / max(size, 0.001);
            float bead = 1.0 - smoothstep(0.8, 1.0, length(from));
            diffuseColor.rgb *= 1.0 - 0.18 * min(damp * 1.5, 1.0);
            roughnessFactor = mix(roughnessFactor, 0.45, damp * 0.6);
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + 0.035, bead);
            totalEmissiveRadiance += vec3(0.85, 0.92, 0.95) * wetLight * bead * smoothstep(0.62, 0.1, length(from - vec3(-0.25, 0.45, 0.25)));
          }
        }
#endif`;

/** Gives everything in the jar the weather and the light of a landscape. */
export function dressItems(look: Pick<Landscape, "dusting" | "fill" | "water" | "wind" | "paper"> & Partial<Pick<InSeason, "leaves">>, vessel: Vessel): void {
  const { dusting: dust, fill, wind: breeze, paper, leaves } = look;
  season.value.set(leaves?.fresh ?? 0, leaves?.turned ?? 0, leaves?.quiet ?? 0, leaves?.deep ?? 0);
  dusting.folded.value = paper ? 1 : 0;
  wind.value.x = breeze?.strength ?? 0.5;
  wind.value.y = breeze?.pace ?? 1;
  dusting.underWater.value.y = waterLook(look, vessel).ripples ?? 0;
  dusting.dustColor.value.set(dust?.color ?? "#ffffff");
  dusting.dust.value = dust?.amount ?? 0;
  dusting.daylight.value = Math.min(Math.max((fill - 0.2) / 0.3, 0), 1);
}

/** Light ripples over what stands below this height. */
export function setItemsWater(level: number | undefined): void {
  dusting.underWater.value.x = level ?? 0;
}

/** Only what is green changes, so stems and bark keep their colours. Petals change on plants that say so. */
const LEAVES = /* glsl */ `
  vec3 inSeason(vec3 own, float kind, vec3 place) {
    float green = smoothstep(0.02, 0.3, (own.g - max(own.r * 0.92, own.b)) / max(own.g, 0.001));
    float bright = dot(own, vec3(0.21, 0.72, 0.07));
    vec3 now = mix(own, own * vec3(1.32, 1.24, 0.72) + vec3(0.012, 0.022, 0.0), season.x * green);
    if (kind < 1.5) {
      now = mix(now, own * vec3(0.62, 0.86, 0.72), season.w * green);
      return mix(now, mix(now, vec3(bright), 0.35), season.z * green * 0.6);
    }
    // What is bright and not green on a plant with flowers is a petal.
    float petal = kind > 4.5 ? smoothstep(0.08, 0.22, bright) * (1.0 - green) : 0.0;
    if (kind > 5.5) green = max(green, petal);
    // Some leaves turn before others, and each turns in patches.
    float early = noise3(place * 4.0) * 0.62 + noise3(place * 26.0) * 0.38;
    float turned = smoothstep(0.0, 0.3, season.y - early * 0.92) * green;
    float warm = noise3(place * 9.0 + 40.0);
    vec3 gold = mix(vec3(0.50, 0.24, 0.035), vec3(0.62, 0.40, 0.07), warm);
    vec3 russet = mix(vec3(0.27, 0.088, 0.03), vec3(0.50, 0.265, 0.06), warm);
    vec3 crimson = mix(vec3(0.27, 0.022, 0.026), vec3(0.46, 0.085, 0.03), warm);
    vec3 autumn = kind < 2.5 || (kind > 4.5 && kind < 5.5) ? gold : kind < 3.5 ? russet : crimson;
    now = mix(now, autumn * (0.3 + bright * 3.0), turned * 0.92);
    vec3 pale = mix(vec3(bright), vec3(0.30, 0.22, 0.13) * (0.4 + bright * 3.0), 0.6);
    return mix(now, pale, max(season.z * max(max(green, turned) * 0.55, petal * 0.85), season.y * petal * (kind < 5.5 ? 0.35 : 0.0)));
  }
`;

/**
 * Lets moss grow over a shape, from 0 for none to 1 for all over. Without any it has no such attribute, which reads as 0.
 * `crept` is what has come from the moss beside it, for each point.
 */
export function setMoss(geometry: THREE.BufferGeometry, amount: number, crept?: Float32Array): void {
  mossy ||= amount > 0 || crept !== undefined;
  if (crept) {
    geometry.setAttribute("moss", new THREE.BufferAttribute(crept.map((moss) => Math.max(moss, amount)), 1));
    return;
  }
  if (amount === 0) {
    geometry.deleteAttribute("moss");
    return;
  }
  const { count } = geometry.getAttribute("position");
  geometry.setAttribute("moss", new THREE.BufferAttribute(new Float32Array(count).fill(amount), 1));
}

/** Whether moss grows on anything yet. */
let mossy = false;

/** What the light and the weather may do to a thing. Most jars need only a little of it. */
const abilities = (cushion: boolean) => ({
  WET: when(() => wetness.wet.value.x > 0),
  MOSSY: when(() => mossy),
  // This never changes, because a cushion is one from the start.
  CUSHION: { most: cushion ? 1 : 0, now: () => (cushion ? 1 : 0) },
  SEASONAL: when(() => season.value.lengthSq() > 0),
  FOLDED: when(() => dusting.folded.value > 0),
  DUSTED: when(() => dusting.dust.value > 0),
  RIPPLED: when(() => dusting.underWater.value.x > 0 && dusting.underWater.value.y > 0),
});

/** Strength, pace and time of the wind. */
const wind = { value: new THREE.Vector3(0, 1, 0) };

/** Moves the plants on to this time, in seconds. Keep the time still for a still jar. */
export function blow(time: number): void {
  wind.value.z = time;
}

/** Adds the dusting to a material, on whatever faces the sky. */
export function addDusting(made: THREE.Material): void {
  const before = made.onBeforeCompile;
  // By default this is the text of the function above, and those that make several programs name each of them.
  const key = made.customProgramCacheKey;
  made.onBeforeCompile = (shader, renderer) => {
    before.call(made, shader, renderer);
    Object.assign(shader.uniforms, dusting, wetness, { season });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "attribute float moss;\nattribute float turns;\nvarying float vTurns;\nvarying float vMoss;\nvarying vec3 vPlace;\nvarying vec3 vOwn;\nvoid main() {\n  vMoss = moss;\n  vTurns = turns;\n  vOwn = position;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `varying float vMoss;\nvarying float vTurns;\nuniform vec4 season;\nvarying vec3 vPlace;\nvarying vec3 vOwn;\nuniform vec2 wet;\nuniform vec4 wetPlaces[${MOST_WET}];\nuniform float wetLight;\n${SHADER_NOISE}\n${LEAVES}\nuniform vec3 dustColor;\nuniform float dust;\nuniform vec2 underWater;\nuniform float folded;\n${RIPPLES_OF_LIGHT}\nvoid main() {`)
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `#include <normal_fragment_maps>
#if MOSSY > 0
        if (vMoss > 0.0) {
          float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          float broad = noise3(vPlace * 7.0) * 0.65 + noise3(vPlace * 19.0) * 0.35;
          float tufts = noise3(vPlace * 95.0) * 0.6 + noise3(vPlace * 210.0) * 0.4;
          // It starts on top and in the damp hollows, and creeps down the sides.
          float grown = up * 0.55 + (broad - 0.5) * 1.1 + (tufts - 0.5) * 0.22;
          float lies = smoothstep(0.0, 0.1, grown - (1.05 - 1.75 * vMoss));
          vec3 green = mix(vec3(0.035, 0.066, 0.014), vec3(0.18, 0.285, 0.062), clamp(tufts * 1.1 - 0.1 + (broad - 0.5) * 0.4, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, green, lies);
          vec3 rough = vec3(tufts, noise3(vPlace * 95.0 + 9.0), noise3(vPlace * 95.0 + 23.0)) - 0.5;
          normal = normalize(normal + rough * 0.9 * lies);
        }
#endif
#if CUSHION > 0
        if (vMoss < 0.0) {
          // Between the blades there are countless smaller ones.
          float tufts = noise3(vOwn * 130.0) * 0.55 + noise3(vOwn * 290.0) * 0.45;
          // Not on the brown stalks.
          float green = smoothstep(0.95, 1.1, diffuseColor.g / max(diffuseColor.r, 0.001));
          diffuseColor.rgb *= mix(1.0, 0.3 + 1.45 * tufts * tufts + 0.5 * tufts, green);
          vec3 rough = vec3(tufts, noise3(vOwn * 150.0 + 9.0), noise3(vOwn * 150.0 + 23.0)) - 0.5;
          normal = normalize(normal + rough * 1.1 * green);
        }
#endif
#if SEASONAL > 0
        if (vTurns > 0.5 && dot(season, season) > 0.0) diffuseColor.rgb = inSeason(diffuseColor.rgb, vTurns, vOwn);
#endif
#if FOLDED > 0
        if (folded > 0.0) {
          // One flat face for each triangle, in one of a few plain colours, with a little grain.
          normal = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition)));
          float bright = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b);
          vec3 hue = diffuseColor.rgb / max(bright, 0.001);
          float grain = fract(sin(dot(floor(vPlace * 260.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
          diffuseColor.rgb = hue * (0.16 + 0.84 * (floor(sqrt(bright) * 5.0 + 0.5) / 5.0)) * (0.95 + 0.07 * grain);
        }
#endif
#if DUSTED > 0
        if (dust > 0.0) {
          float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          // Only faces near the edge need its grain. It is smooth noise, because cells would show as chequers.
          if (up > 0.86 - dust) {
            float uneven = noise3(vPlace * 48.0) * 0.55 + noise3(vPlace * 130.0 + 9.0) * 0.45;
            float lies = smoothstep(1.0 - dust, 1.12 - dust, up + (uneven - 0.5) * 0.28);
            diffuseColor.rgb = mix(diffuseColor.rgb, dustColor, lies * 0.94);
          }
        }
#endif
#if RIPPLED > 0
        if (vPlace.y < underWater.x && underWater.y > 0.0) {
          float up = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
          diffuseColor.rgb *= 1.0 + underWater.y * smoothstep(-0.2, 0.7, up) * (ripplesOfLight(vPlace.xz + vPlace.y * 0.3) - 0.25);
        }
#endif
        ${BEADS}`,
      );
  };
  made.customProgramCacheKey = () => `dusted ${made.type} ${key.call(made)}`;
}

function material(brightness: number, cushion = false): THREE.Material {
  const made = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(brightness),
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  made.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind;
    // A shape without glow, or one that stands stiff, has no such attribute, which reads as 0.
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        "attribute float glow;\nattribute float sways;\nuniform vec3 wind;\nvarying float vGlow;\nvoid main() {\n  vGlow = glow;",
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        if (sways * wind.x > 0.0) {
          vec2 stands = modelMatrix[3].xz;
          vec2 leaf = stands + position.xz;
          float t = wind.z * wind.y;
          // A slow breath passes through the whole jar, each plant answers in its own time, and leaves tremble a little.
          float breath = sin(t * 0.9 + leaf.x * 2.1 - leaf.y * 1.6) + 0.45 * sin(t * 1.7 + stands.x * 9.0 + stands.y * 7.0);
          float across = sin(t * 1.25 + stands.x * 5.0 - leaf.y * 3.0);
          float tremble = 0.16 * sin(t * 4.3 + position.x * 31.0 + position.y * 17.0 + position.z * 23.0);
          float bends = sways * wind.x * pow(max(position.y, 0.0), 1.35) * 0.055;
          transformed.xz += bends * vec2(breath + tremble, 0.6 * across + tremble);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "varying float vGlow;\nuniform float daylight;\nvoid main() {")
      .replace("#include <emissivemap_fragment>", "// A little glow is only daylight coming through a thin leaf, so it goes when the day does.\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * mix(smoothstep(0.5, 0.65, vGlow) * 2.4, 1.0, daylight);");
  };
  addDusting(made);
  return leanly(shadeFoot(made), abilities(cushion));
}

export type Materials = Record<"plain" | "hovered" | "selected", THREE.Material> & {
  /** For its shadow, when that moves too. */
  shadow?: THREE.Material;
};

/** Everything made in code is coloured by its vertices, so these three cover it all but cushions of moss. */
export const MATERIALS: Materials = {
  plain: material(1),
  hovered: material(1.14),
  selected: material(1.2),
};
/** The fine look of moss is dear, and only cushions have it. */
const CUSHIONS: Materials = {
  plain: material(1, true),
  hovered: material(1.14, true),
  selected: material(1.2, true),
};

/** Models made in Blender bring their own pictures. */
const modelled = new WeakMap<Shape, Materials>();

export const materialsFor = (shape: Shape): Materials => modelled.get(shape) ?? (shape.drapes ? CUSHIONS : MATERIALS);

/**
 * One of each kind of thing that is put in jars: made in code, and modelled in Blender. Preparing these before anything
 * is there means that the first plant and the first stone don't have to wait for their shaders. They stay hidden.
 */
export function standIns(): THREE.Object3D {
  const picture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  picture.colorSpace = THREE.SRGBColorSpace;
  const modelled = new THREE.MeshStandardMaterial({ map: picture, normalMap: new THREE.DataTexture(new Uint8Array(4), 1, 1), side: THREE.DoubleSide });
  addDusting(modelled);
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]] as const) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  }
  const group = new THREE.Group();
  // three.js prepares what is hidden as well, for the screen and for the reflection in water.
  group.visible = false;
  group.add(...[MATERIALS.plain, shadeFoot(modelled)].map((material) => new THREE.Mesh(geometry, material)));
  return group;
}

const loading = new Map<string, Promise<void>>();

/** Loads models by name, each only once. One that fails is left out, and its items are drawn as if made in code. */
export async function loadModels(names: readonly string[]): Promise<void> {
  const load = async (name: string) => {
    try {
      addModel(name, await loadModel(name));
    } catch (error) {
      console.warn(`The model ${name} could not be loaded`, error);
    }
  };
  for (const name of names) if (!loading.has(name)) loading.set(name, load(name));
  await Promise.all(names.map((name) => loading.get(name)));
}

/** Models with something that moves in the wind although it doesn't grow. */
const stirring = new Set<string>();
export const stirs = (model: string | null): boolean => model !== null && stirring.has(model);

type Mesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

/** Only the places and triangles of a shape that is never drawn. */
const bareShape = (geometry: THREE.BufferGeometry): Shape => ({
  positions: geometry.getAttribute("position").array as Float32Array,
  normals: new Float32Array(),
  colors: new Float32Array(),
  indices: Uint32Array.from(geometry.index!.array),
});

async function loadModel(name: string): Promise<Shape> {
  const { scene } = await modelLoader.loadAsync(`models/${name}.glb`);
  const meshes: Mesh[] = [];
  scene.traverse((one) => void (one instanceof THREE.Mesh && meshes.push(one as Mesh)));
  const mesh = meshes.find(({ name }) => name !== "turning" && name !== "lying")!;
  const lying = meshes.find((one) => one.name === "lying");
  const moving = meshes.find((one) => one.name === "turning");
  // It joins the rest at once, so that one thing in the jar stays one thing for whatever picks, measures or draws it.
  const parts = [mesh, ...(moving ? [moving] : [])].map(unpacked);
  const values = (attribute: string) => joined(parts.map((part) => part.getAttribute(attribute).array));
  const positions = values("position");
  const standing = parts[0]!.getAttribute("position").count;
  const turning: Turning | undefined = moving && {
    motion: motionOf(name),
    ...axisOf(moving),
    part: Float32Array.from({ length: positions.length / 3 }, (_, i) => (i < standing ? 0 : 1)),
  };
  const hangs = clothOf(name, positions);
  if (turning || hangs) stirring.add(name);
  const shape: Shape = {
    positions,
    normals: values("normal"),
    colors: new Float32Array(positions.length).fill(1),
    uvs: values("uv"),
    indices: Uint32Array.from(parts.flatMap((part, i) => Array.from(part.index!.array, (at) => at + (i ? standing : 0)))),
    ...(hangs && { hangs }),
    ...(turning && { turning: turning.part }),
    ...(lying && { lying: bareShape(unpacked(lying)) }),
  };
  if (mesh.material.map) mesh.material.map.anisotropy = 8;
  const lit = (brightness: number) => {
    const copy = mesh.material.clone();
    copy.color.setScalar(brightness);
    // three.js writes the name into the shader, and the browser would keep one for every name.
    copy.name = "";
    if (hangs) addFlutter(copy, wind);
    if (turning) addTurning(copy, turning, wind);
    addDusting(copy);
    return leanly(shadeFoot(copy), abilities(false));
  };
  modelled.set(shape, { plain: lit(1), hovered: lit(1.14), selected: lit(1.2), ...(turning && { shadow: turningShadow(turning, wind) }) });
  return shape;
}

function joined(parts: readonly ArrayLike<number>[]): Float32Array {
  const all = new Float32Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
