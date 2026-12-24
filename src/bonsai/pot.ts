import * as THREE from "three";
import { goAround } from "../render/around";
import { SHADER_NOISE } from "../render/noise";
import type { PotName } from "../sim/bonsai/pots";
import { DEEPER, TRAY, TRAY_WALL, TRAYS } from "../sim/bonsai/tray";
import type { Vessel } from "../sim/vessel";

type Row = readonly [radius: number, y: number];

/** Goes around the pot with this outline, which is measured from its round corners. */
function turned(vessel: Vessel, rows: readonly Row[], detail = 96): THREE.BufferGeometry {
  const steps = goAround(vessel, detail);
  const positions = rows.flatMap(([radius, y]) => steps.flatMap(({ cx, cz, nx, nz }) => (radius === 0 ? [0, y, 0] : [cx + nx * radius, y, cz + nz * radius])));
  const indices: number[] = [];
  for (let row = 0; row < rows.length - 1; row++) {
    for (let i = 0; i < steps.length - 1; i++) {
      const [a, b] = [row * steps.length + i, (row + 1) * steps.length + i];
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The way around ends where it began, and should not show a seam there.
  const normals = geometry.getAttribute("normal");
  for (let row = 0; row < rows.length; row++) {
    const [a, b] = [row * steps.length, (row + 1) * steps.length - 1];
    const [x, y, z] = [normals.getX(a) + normals.getX(b), normals.getY(a) + normals.getY(b), normals.getZ(a) + normals.getZ(b)];
    const long = Math.hypot(x, y, z) || 1;
    for (const at of [a, b]) normals.setXYZ(at, x / long, y / long, z / long);
  }
  return geometry;
}

/** A material whose colour is painted by a piece of shader that knows `place`, where it is in the scene. */
function painted(name: string, parameters: THREE.MeshStandardMaterialParameters, paint: string): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial(parameters);
  material.customProgramCacheKey = () => `bonsai ${name}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 place;\nvoid main() {")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nplace = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `varying vec3 place;\n${SHADER_NOISE}\nvoid main() {`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${paint}`);
  };
  return material;
}

const RIM = TRAY.rim;
/** The lip begins this far below the rim, and the glaze ends this far above the foot. */
const LIP = 0.05;
const BARE = 0.024;
/** The first pot begins this high, and its stand ends here. Those of a deeper one are lower. */
const UNDER = 0.122;
const STAND = 0.07;

type Color = readonly [r: number, g: number, b: number];
interface Look {
  /** Its outline from the foot to below the lip: how far in from the widest place of the wall, and how far up, from 0 to 1. */
  wall: readonly Row[];
  /** How far the lip stands out. */
  lip: number;
  deeper?: number;
  color: string;
  roughness: number;
  /** The glaze where it is thick and where it is thin, how much of both there is, and the clay below it. Without a glaze, all is clay. */
  glaze?: { deep: Color; pale: Color; clouds: number; thin: number };
  clay: Color;
}

/** The foot is round, and the wall comes out a little on its way up. */
const BELLY: readonly Row[] = [[-0.06, 0], [-0.036, 0.013], [-0.02, 0.063], [-0.011, 0.174], [-0.006, 0.342], [-0.002, 0.59], [-0.004, 0.807], [-0.012, 1]];
/** Like a bowl, which goes in far down to a small foot. */
const BOWL: readonly Row[] = [[-0.14, 0], [-0.115, 0.02], [-0.088, 0.12], [-0.058, 0.3], [-0.032, 0.52], [-0.014, 0.76], [-0.006, 1]];
/** Straight, and wider at the top. */
const STRAIGHT: readonly Row[] = [[-0.05, 0], [-0.036, 0.008], [-0.03, 0.03], [-0.022, 0.35], [-0.014, 0.7], [-0.008, 1]];
const DRUM: readonly Row[] = [[-0.09, 0], [-0.07, 0.014], [-0.054, 0.07], [-0.03, 0.22], [-0.01, 0.45], [0, 0.7], [-0.01, 1]];

const LOOKS: Record<PotName, Look> = {
  blue: { wall: BELLY, lip: 0.032, color: "#587888", roughness: 0.3, glaze: { deep: [0.035, 0.085, 0.12], pale: [0.4, 0.49, 0.47], clouds: 0.45, thin: 0.6 }, clay: [0.2, 0.095, 0.055] },
  clay: { wall: STRAIGHT, lip: 0.02, color: "#7a4c3a", roughness: 0.82, clay: [0.17, 0.075, 0.045] },
  oval: { wall: BOWL, lip: 0.026, color: "#d9d2bf", roughness: 0.34, glaze: { deep: [0.5, 0.46, 0.36], pale: [0.8, 0.77, 0.68], clouds: 0.3, thin: 0.25 }, clay: [0.33, 0.19, 0.11] },
  square: { wall: STRAIGHT, lip: 0.03, deeper: DEEPER, color: "#7f9c84", roughness: 0.26, glaze: { deep: [0.1, 0.19, 0.14], pale: [0.45, 0.56, 0.45], clouds: 0.35, thin: 0.55 }, clay: [0.24, 0.12, 0.07] },
  round: { wall: DRUM, lip: 0.014, color: "#2f2320", roughness: 0.22, glaze: { deep: [0.008, 0.006, 0.006], pale: [0.26, 0.09, 0.03], clouds: 0.5, thin: 0.85 }, clay: [0.13, 0.07, 0.05] },
};
/** How high the wooden stand below a pot is. */
export const standOf = (pot: PotName): number => STAND - (LOOKS[pot].deeper ?? 0);

const vec = (color: Color) => `vec3(${color.map((part) => part.toFixed(4)).join(", ")})`;
function clayOf(name: PotName, { color, roughness, glaze, clay }: Look, under: number): THREE.MeshStandardMaterial {
  const parameters = { color, roughness, side: THREE.DoubleSide };
  if (!glaze) {
    return painted(
      name,
      parameters,
      /* glsl */ `
      // Bare clay from the fire: warmer and darker in clouds, with fine lines from the hand that smoothed it.
      float cloud = noise3(place * vec3(3.2, 6.0, 3.2)) * 0.65 + noise3(place * vec3(11.0, 16.0, 11.0)) * 0.35;
      float line = noise3(vec3(place.x * 5.0, place.y * 190.0, place.z * 5.0));
      float grit = noise3(place * 130.0);
      diffuseColor.rgb = mix(${vec(clay)}, diffuseColor.rgb * 1.12, smoothstep(0.25, 0.75, cloud));
      diffuseColor.rgb *= 0.86 + 0.18 * line + 0.14 * grit;
      // Hands and years have made the lip smooth.
      roughnessFactor -= 0.22 * smoothstep(${(RIM - LIP).toFixed(3)}, ${RIM.toFixed(3)}, place.y) + 0.12 * cloud;`,
    );
  }
  return painted(
    name,
    parameters,
    /* glsl */ `
      float cloud = noise3(place * vec3(7.0, 11.0, 7.0));
      float runs = noise3(vec3(place.x * 34.0, place.y * 5.0, place.z * 34.0));
      // It ran down while it melted: thin and pale at every edge, thick and deep in the hollow below the lip.
      float hollow = smoothstep(${(RIM - LIP - 0.09).toFixed(3)}, ${(RIM - LIP).toFixed(3)}, place.y) * (1.0 - smoothstep(${(RIM - LIP).toFixed(3)}, ${(RIM - LIP + 0.012).toFixed(3)}, place.y));
      float edge = smoothstep(${(RIM - 0.014).toFixed(3)}, ${RIM.toFixed(3)}, place.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(glaze.deep)}, clamp(hollow * (0.55 + runs * 0.5) + (cloud - 0.5) * 0.5, 0.0, 0.85));
      diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(glaze.pale)}, clamp(smoothstep(0.55, 0.8, runs * 0.6 + cloud * 0.4) * ${glaze.clouds.toFixed(2)} + edge * ${glaze.thin.toFixed(2)}, 0.0, 0.8));
      // Iron in the clay comes through as small dark points, few and of all sizes.
      vec3 cell = floor(place * 62.0);
      float iron = hash3(cell);
      float speck = smoothstep(0.34, 0.2, length(fract(place * 62.0) - 0.5) / (0.25 + 0.75 * hash3(cell + 3.1))) * step(0.86, iron);
      diffuseColor.rgb *= 1.0 - 0.45 * speck;
      // The foot was left bare, and the glaze stops there in an uneven line.
      float bare = 1.0 - smoothstep(-0.004, 0.004, place.y - ${(under + BARE).toFixed(3)} - (runs - 0.5) * 0.022);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(clay)} * (0.8 + 0.4 * noise3(place * 60.0)), bare);
      roughnessFactor = mix(roughnessFactor, 0.85, bare);`,
  );
}

/** A pot on four feet, and the low wooden stand below it. */
export function createPot(name: PotName): THREE.Object3D {
  const pot = new THREE.Group();
  const vessel = TRAYS[name];
  const look = LOOKS[name];
  const { core, innerRadius } = vessel;
  const WALL = innerRadius + TRAY_WALL;
  const under = UNDER - (look.deeper ?? 0);
  const stand = standOf(name);
  const clay = clayOf(name, look, under);
  const below = RIM - LIP - 0.012;
  const { wall, lip } = look;
  pot.add(
    new THREE.Mesh(
      turned(vessel, [
        [0, under], ...wall.map(([out, up]): Row => [WALL + out, under + (below - under) * up]),
        [WALL - 0.006, RIM - LIP], [WALL + lip - 0.014, RIM - LIP + 0.008], [WALL + lip - 0.002, RIM - LIP + 0.022], [WALL + lip, RIM - 0.016], [WALL + lip - 0.006, RIM - 0.004], [WALL + lip - 0.018, RIM],
        [WALL - 0.03, RIM], [WALL - 0.042, RIM - 0.008], [WALL - 0.05, RIM - 0.02], [WALL - 0.057, RIM - 0.1],
      ]),
      clay,
    ),
  );
  // Each foot goes a little way around its corner. On a round pot it is only a short piece of the way.
  const round = innerRadius > 0.3;
  const foot = new THREE.Shape();
  const far = WALL + wall[0]![0] + 0.01;
  const near = Math.max(far - 0.06, 0.01);
  const [from, to] = round ? [Math.PI / 4 - 0.3, Math.PI / 4 + 0.3] : [-0.35, Math.PI / 2 + 0.35];
  foot.absarc(0, 0, far, from, to, false);
  foot.absarc(0, 0, near, to, from, true);
  const footing = new THREE.ExtrudeGeometry(foot, { depth: 0.05, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 }).rotateX(Math.PI / 2).translate(0, under + 0.006, 0);
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, z], i) => {
    const mesh = new THREE.Mesh(footing, clay);
    mesh.position.set(x! * core.x, 0, z! * core.z);
    mesh.rotation.y = -i * (Math.PI / 2);
    pot.add(mesh);
  });

  const reach = vessel.baseReach!;
  const wood = painted(
    "stand",
    { color: "#5a3a26", roughness: 0.52 },
    /* glsl */ `
      // Long grain, with the rings of the tree wandering through it.
      float wander = noise3(vec3(place.x * 1.6, place.y * 5.0, place.z * 4.0));
      float rings = sin((place.z * 9.0 + place.y * 26.0 + wander * 4.5) * 6.2832);
      float grain = noise3(vec3(place.x * 9.0, place.y * 160.0, place.z * 160.0));
      diffuseColor.rgb *= 0.86 + 0.16 * rings + 0.34 * (grain - 0.5);
      roughnessFactor += 0.18 * (grain - 0.5);`,
  );
  const top = turned(vessel, [[0, -0.066], [reach - 0.035, -0.066], [reach - 0.03, -0.045], [reach - 0.006, -0.042], [reach, -0.034], [reach, -0.012], [reach - 0.003, -0.004], [reach - 0.012, -0.001], [0, -0.001]], 260).translate(0, stand, 0);
  pot.add(new THREE.Mesh(top, wood));
  // Every stand is as high as any other.
  const high = vessel.base! + stand - 0.04;
  const leg = new THREE.BoxGeometry(round ? 0.12 : 0.2, high, 0.07);
  const [legX, legZ] = round ? [core.x + (reach - 0.16) * Math.SQRT1_2, core.z + (reach - 0.16) * Math.SQRT1_2] : [core.x - 0.02, core.z + reach - 0.16];
  for (const x of [1, -1]) {
    for (const z of [1, -1]) {
      const mesh = new THREE.Mesh(leg, wood);
      mesh.position.set(x * legX, stand - 0.04 - high / 2, z * legZ);
      pot.add(mesh);
    }
  }
  for (const part of pot.children) part.castShadow = part.receiveShadow = true;
  return pot;
}
