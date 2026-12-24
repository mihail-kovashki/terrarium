import * as THREE from "three";
import { goAround } from "../render/around";
import { SHADER_NOISE } from "../render/noise";
import { TRAY, TRAY_WALL } from "../sim/bonsai/tray";

type Row = readonly [radius: number, y: number];

/** Goes around the tray with this outline, which is measured from its round corners. */
function turned(rows: readonly Row[], detail = 96): THREE.BufferGeometry {
  const steps = goAround(TRAY, detail);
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
const WALL = TRAY.innerRadius + TRAY_WALL;
/** The lip begins this far below the rim, and the glaze ends this far above the foot. */
const LIP = 0.05;
const BARE = 0.146;
/** The pot begins this high, and the stand ends here. */
const UNDER = 0.122;
export const STAND = 0.07;

/** A shallow glazed pot on four feet, and the low wooden stand below it. */
export function createPot(): THREE.Object3D {
  const pot = new THREE.Group();
  const glaze = painted(
    "glaze",
    { color: "#587888", roughness: 0.3, side: THREE.DoubleSide },
    /* glsl */ `
      float cloud = noise3(place * vec3(7.0, 11.0, 7.0));
      float runs = noise3(vec3(place.x * 34.0, place.y * 5.0, place.z * 34.0));
      // It ran down while it melted: thin and pale at every edge, thick and deep in the hollow below the lip.
      float hollow = smoothstep(${(RIM - LIP - 0.09).toFixed(3)}, ${(RIM - LIP).toFixed(3)}, place.y) * (1.0 - smoothstep(${(RIM - LIP).toFixed(3)}, ${(RIM - LIP + 0.012).toFixed(3)}, place.y));
      float edge = smoothstep(${(RIM - 0.014).toFixed(3)}, ${RIM.toFixed(3)}, place.y);
      vec3 deep = vec3(0.035, 0.085, 0.12);
      vec3 pale = vec3(0.4, 0.49, 0.47);
      vec3 clay = vec3(0.2, 0.095, 0.055);
      diffuseColor.rgb = mix(diffuseColor.rgb, deep, clamp(hollow * (0.55 + runs * 0.5) + (cloud - 0.5) * 0.5, 0.0, 0.85));
      diffuseColor.rgb = mix(diffuseColor.rgb, pale, clamp(smoothstep(0.55, 0.8, runs * 0.6 + cloud * 0.4) * 0.45 + edge * 0.6, 0.0, 0.8));
      // Iron in the clay comes through as small dark points, few and of all sizes.
      vec3 cell = floor(place * 62.0);
      float iron = hash3(cell);
      float speck = smoothstep(0.34, 0.2, length(fract(place * 62.0) - 0.5) / (0.25 + 0.75 * hash3(cell + 3.1))) * step(0.86, iron);
      diffuseColor.rgb *= 1.0 - 0.45 * speck;
      // The foot was left bare, and the glaze stops there in an uneven line.
      float bare = 1.0 - smoothstep(-0.004, 0.004, place.y - ${BARE.toFixed(3)} - (runs - 0.5) * 0.022);
      diffuseColor.rgb = mix(diffuseColor.rgb, clay * (0.8 + 0.4 * noise3(place * 60.0)), bare);
      roughnessFactor = mix(roughnessFactor, 0.85, bare);`,
  );
  pot.add(
    new THREE.Mesh(
      turned([
        [0, UNDER], [WALL - 0.06, UNDER], [WALL - 0.036, UNDER + 0.002], [WALL - 0.02, UNDER + 0.01], [WALL - 0.011, UNDER + 0.028], [WALL - 0.006, UNDER + 0.055], [WALL - 0.002, UNDER + 0.095], [WALL - 0.004, UNDER + 0.13], [WALL - 0.012, RIM - LIP - 0.012],
        [WALL - 0.006, RIM - LIP], [WALL + 0.018, RIM - LIP + 0.008], [WALL + 0.03, RIM - LIP + 0.022], [WALL + 0.032, RIM - 0.016], [WALL + 0.026, RIM - 0.004], [WALL + 0.014, RIM],
        [WALL - 0.03, RIM], [WALL - 0.042, RIM - 0.008], [WALL - 0.05, RIM - 0.02], [WALL - 0.057, RIM - 0.1],
      ]),
      glaze,
    ),
  );
  // Each foot goes a little way around its corner.
  const { core } = TRAY;
  const foot = new THREE.Shape();
  const [near, far] = [TRAY.innerRadius - 0.055, WALL - 0.05];
  foot.absarc(0, 0, far, -0.35, Math.PI / 2 + 0.35, false);
  foot.absarc(0, 0, near, Math.PI / 2 + 0.35, -0.35, true);
  const footing = new THREE.ExtrudeGeometry(foot, { depth: 0.05, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 16 }).rotateX(Math.PI / 2).translate(0, UNDER + 0.006, 0);
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([x, z], i) => {
    const mesh = new THREE.Mesh(footing, glaze);
    mesh.position.set(x! * core.x, 0, z! * core.z);
    mesh.rotation.y = -i * (Math.PI / 2);
    pot.add(mesh);
  });

  const low = TRAY.base!;
  const reach = TRAY.baseReach!;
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
  const top = turned([[0, -0.066], [reach - 0.035, -0.066], [reach - 0.03, -0.045], [reach - 0.006, -0.042], [reach, -0.034], [reach, -0.012], [reach - 0.003, -0.004], [reach - 0.012, -0.001], [0, -0.001]], 260).translate(0, STAND, 0);
  pot.add(new THREE.Mesh(top, wood));
  const leg = new THREE.BoxGeometry(0.2, low + STAND - 0.04, 0.07);
  for (const x of [1, -1]) {
    for (const z of [1, -1]) {
      const mesh = new THREE.Mesh(leg, wood);
      mesh.position.set(x * (core.x - 0.02), STAND - 0.04 - (low + STAND - 0.04) / 2, z * (core.z + reach - 0.16));
      pot.add(mesh);
    }
  }
  for (const part of pot.children) part.castShadow = part.receiveShadow = true;
  return pot;
}
