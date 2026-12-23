import * as THREE from "three";
import { JAR } from "../sim/jar";

export type GlassKind = "real" | "fake";

/** The silhouette of the glass, with a softly rounded lip and, if asked for, the inner wall. */
function outline(withInnerWall: boolean): THREE.Vector2[] {
  const outer = JAR.outer.slice(0, -1);
  const [outerRadius] = JAR.outer.at(-1)!;
  const [innerRadius] = JAR.inner.at(-1)!;
  const middle = (outerRadius + innerRadius) / 2;
  const bead = (outerRadius - innerRadius) * 0.72;

  const points = outer.map(([r, y]) => new THREE.Vector2(r, y));
  for (let i = 0; i <= 12; i++) {
    const a = -0.8 + (i / 12) * (Math.PI + 1.6);
    points.push(
      new THREE.Vector2(
        middle + Math.cos(a) * bead,
        JAR.rim - bead + Math.sin(a) * bead,
      ),
    );
  }
  if (!withInnerWall) return points;
  for (const [r, y] of [...JAR.inner].slice(0, -1).reverse()) {
    points.push(new THREE.Vector2(r, y));
  }
  return points;
}

/** Two ways of drawing the same jar, so they can be compared. */
export function createGlass(kind: GlassKind): THREE.Object3D {
  const real = kind === "real";
  const geometry = new THREE.LatheGeometry(outline(real), 128);
  return real ? realGlass(geometry) : fakeGlass(geometry);
}

/**
 * Real refraction. Three.js draws everything behind the glass to a texture
 * first, then bends what it reads from it.
 */
function realGlass(geometry: THREE.BufferGeometry): THREE.Object3D {
  return new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      roughness: 0.02,
      transmission: 1,
      ior: 1.45,
      thickness: 0.12,
      attenuationColor: "#bfe0d2",
      attenuationDistance: 1.1,
      side: THREE.DoubleSide,
    }),
  );
}

const TINT = new THREE.Color("#5f7a70");

/**
 * No refraction: reflections and highlights cover whatever is behind them,
 * and the glass turns denser and slightly green towards its edges,
 * where a real wall is seen side-on. Only the outside is drawn, because an inner
 * wall that bends nothing shows up as a stray line across the soil.
 */
function fakeGlass(geometry: THREE.BufferGeometry): THREE.Object3D {
  const glass = new THREE.Group();
  // The far wall first, then the near one, so that both blend over the contents.
  for (const [order, side] of [THREE.BackSide, THREE.FrontSide].entries()) {
    const material = new THREE.MeshStandardMaterial({
      color: "#000000",
      roughness: 0.04,
      transparent: true,
      depthWrite: false,
      side,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tint = { value: TINT };
      shader.fragmentShader = shader.fragmentShader
        .replace("void main() {", "uniform vec3 tint;\nvoid main() {")
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          float facing = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          float density = 0.05 + 0.6 * pow(1.0 - facing, 3.5);
          // Blending happens after colours are encoded for the screen, so a
          // reflection covers what is behind it instead of being added to it.
          float strength = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
          float shine = 1.0 - exp(-2.6 * strength);
          float cover = density + shine * (1.0 - density);
          vec3 glint = totalSpecular / max(strength, 1e-4);
          gl_FragColor = vec4(mix(tint, glint, shine / cover), cover);
          `,
        );
    };
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 10 + order;
    glass.add(mesh);
  }
  return glass;
}
