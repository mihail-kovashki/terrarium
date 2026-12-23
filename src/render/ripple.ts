import * as THREE from "three";
import { innerRadiusAt, type Vessel } from "../sim/vessel";

/** How long a ring takes to spread and fade, in seconds, and how far it gets. */
const LASTS = 2.4;
const REACH = 0.62;

export interface Ripple {
  mesh: THREE.Mesh;
  /** Starts a ring where something met the water. A new one takes the place of the last. */
  start(x: number, level: number, z: number, size: number): void;
  stop(): void;
  /** Moves it on, and returns whether it is still spreading. */
  step(seconds: number): boolean;
}

/** One soft ring on still water. It lies just above the surface, and the ground and the glass cut it off. */
export function createRipple(vessel: Vessel): Ripple {
  const uniforms = { age: { value: 0 }, wall: { value: 0 }, core: { value: new THREE.Vector2(vessel.core.x, vessel.core.z) }, strength: { value: 1 } };
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(REACH, 48).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 from;
        varying vec2 inJar;
        void main() {
          from = position.xz;
          vec4 world = modelMatrix * vec4(position, 1.0);
          inJar = world.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform float age;
        uniform float wall;
        uniform vec2 core;
        uniform float strength;
        varying vec2 from;
        varying vec2 inJar;
        void main() {
          if (length(max(abs(inJar) - core, 0.0)) > wall) discard;
          float away = length(from) / ${REACH.toFixed(2)};
          // It slows down as it widens, with a fainter one behind it.
          float front = 1.0 - pow(1.0 - age, 1.8);
          float width = 0.022 + 0.03 * age;
          float ahead = (away - front * 0.92) / width;
          float behind = (away - front * 0.66) / width;
          float wave = exp(-ahead * ahead) + 0.45 * exp(-behind * behind);
          float trough = exp(-pow(ahead + 1.7, 2.0));
          float fade = strength * pow(1.0 - age, 1.4) * smoothstep(0.0, 0.05, age);
          float light = wave * 0.42 * fade;
          float dark = trough * 0.2 * fade;
          float cover = light + dark;
          gl_FragColor = vec4(mix(vec3(0.05, 0.08, 0.08), vec3(0.93, 0.96, 0.94), light / max(cover, 1e-4)), cover);
        }`,
    }),
  );
  mesh.visible = false;
  // Above the water and below the glass.
  mesh.renderOrder = 8;

  return {
    mesh,
    start(x, level, z, size) {
      mesh.position.set(x, level + 0.0015, z);
      uniforms.age.value = 0;
      uniforms.wall.value = innerRadiusAt(vessel, level);
      uniforms.strength.value = Math.min(0.6 + size * 0.4, 1);
      mesh.visible = true;
    },
    stop() {
      mesh.visible = false;
    },
    step(seconds) {
      if (!mesh.visible) return false;
      uniforms.age.value += seconds / LASTS;
      if (uniforms.age.value >= 1) mesh.visible = false;
      // The last step has to be drawn as well, so that it is gone from the picture.
      return true;
    },
  };
}
