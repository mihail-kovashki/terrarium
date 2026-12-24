import * as THREE from "three";
import { materialOf } from "../materials";
import { groundHeight, type Ground } from "../sim/ground";
import { surfaceAt, type Layer } from "../sim/layers";
import { createRandom } from "../sim/random";
import { soilHeight, soilPoint } from "../sim/soil";
import { CELL, fromCore, type Vessel } from "../sim/vessel";
import { MOONLIGHT, UNDER_MOON } from "./moonlight";

/** Tufts around each point of the ground's grid. */
const EACH = 4;

/** Little tufts that stand up from painted moss, so that it is soft from close by and at its edges. */
export function createCarpetView(vessel: Vessel) {
  const most = vessel.grid.columns * vessel.grid.rows * EACH;
  const material = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, MOONLIGHT);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${UNDER_MOON}\nvoid main() {`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = underMoon(diffuseColor.rgb);");
  };
  const mesh = new THREE.InstancedMesh(tuft(), material, most);
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  let shown: { layers: readonly Layer[]; ground: Ground; grass: string | undefined } | undefined;

  // Where each tuft stands around its point, how it is turned and how large it is never changes.
  const random = createRandom(7);
  const own = Array.from({ length: most }, () => ({
    x: (random() - 0.5) * CELL * 1.5,
    z: (random() - 0.5) * CELL * 1.5,
    turn: new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, random() * Math.PI * 2),
    size: 0.7 + random() * 0.6,
    shade: random(),
  }));
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const up = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  const light = new THREE.Color();

  return {
    mesh,
    /** Brings the tufts up to date with the ground. Nothing grows where a rock or a piece of wood lies. */
    step(layers: readonly Layer[], ground: Ground, wornAt: (x: number, z: number) => number, trodden: boolean, grass?: string): boolean {
      if (shown?.layers === layers && shown.ground === ground && shown.grass === grass && !trodden) return false;
      const carpets = layers.some((layer) => materialOf(layer.material).kind === "carpet");
      shown = { layers, ground, grass };
      if (!carpets && grass === undefined) {
        const any = mesh.count > 0;
        mesh.count = 0;
        return any;
      }
      const { soil } = ground;
      let count = 0;
      for (let at = 0; at < soil.heights.length; at++) {
        const name = surfaceAt(layers, at);
        const look = name === undefined ? undefined : materialOf(name);
        // What grows by itself is only painted on the ground. Where feet have opened it, its edge stands up.
        const edge = name === undefined && grass !== undefined;
        if (look?.kind !== "carpet" && !edge) continue;
        const thick = edge ? 0.03 : layers.findLast(({ material }) => material === name)!.thickness[at]!;
        if (thick < 0.012) continue;
        const { x, z } = soilPoint(vessel, at);
        for (let i = 0; i < EACH; i++) {
          const mine = own[at * EACH + i]!;
          const [px, pz] = [x + mine.x, z + mine.z];
          if (fromCore(vessel, px, pz) > vessel.innerRadius - 0.01) continue;
          // Each holds out for a time of its own.
          const worn = wornAt(px, pz);
          if (worn > 0.42 + 0.34 * mine.shade || (edge && worn < 0.1 + 0.3 * mine.size * mine.shade)) continue;
          const height = soilHeight(soil, px, pz);
          if (groundHeight(ground, px, pz) - height > 0.012) continue;
          up.set(soilHeight(soil, px - 0.03, pz) - soilHeight(soil, px + 0.03, pz), 0.06, soilHeight(soil, px, pz - 0.03) - soilHeight(soil, px, pz + 0.03));
          lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, up.normalize());
          const [high, wide, even] = look?.tufts ?? [0.95, 1, 0.35];
          // Along a path they are of every size, down to a few blades.
          const full = (edge ? 0.35 + 0.75 * ((mine.shade * 7) % 1) : mine.size) * Math.min(thick / 0.03, 1) * (1 - 0.7 * worn);
          size.set(full * wide, full * high, full * wide);
          matrix.compose(place.set(px, height - 0.003, pz), lean.multiply(mine.turn), size);
          mesh.setMatrixAt(count, matrix);
          if (edge) color.set(grass).multiplyScalar(1.7 + 0.9 * mine.shade);
          else color.set(look!.dark).lerp(light.set(look!.light), even + mine.shade * (1 - even));
          mesh.setColorAt(count, color);
          count += 1;
        }
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return true;
    },
  };
}

/** A few short blades leaning outwards, dark at the foot and light at the tips. */
function tuft(): THREE.BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const BLADES = 7;
  for (let i = 0; i < BLADES; i++) {
    const angle = (i / BLADES) * Math.PI * 2 + (i % 2) * 0.3;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const out = 0.006 + (i % 3) * 0.007;
    const high = 0.034 - (i % 3) * 0.006;
    const wide = 0.0065;
    const foot = [cos * 0.004, sin * 0.004] as const;
    points.push(foot[0] - sin * wide, 0, foot[1] + cos * wide, foot[0] + sin * wide, 0, foot[1] - cos * wide, cos * out, high, sin * out);
    colors.push(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1.15, 1.15, 1.15);
    // Lit mostly from above, like the carpet it belongs to.
    for (let corner = 0; corner < 3; corner++) normals.push(cos * 0.35, 0.94, sin * 0.35);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
