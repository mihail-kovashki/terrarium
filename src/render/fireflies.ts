import * as THREE from "three";
import { createRandom, type Random } from "../sim/random";
import { innerRadiusAt, pullIn, type Vessel } from "../sim/vessel";

export const MOST_FIREFLIES = 12;
/** Between two flights it stays dark for a while. */
const FLIGHT = { shortest: 9, longest: 17 };
const DARK = { shortest: 1, longest: 7 };
/** How quickly its light follows what it should be, so that it never goes out at once. Per second. */
const DIM = 2.5;
/** This near the glass or the ground they turn away. */
const CLEAR = 0.09;

export interface Fireflies {
  points: THREE.Points;
  /** Whether any is out, so that the jar has to be drawn more often. */
  readonly out: boolean;
  /** Moves them on. `night` is how dark it is, from 0 to 1. */
  step(plants: readonly number[], night: number, seconds: number): void;
}

/** What they need to know about the jar. */
export interface Garden {
  /** The top of a plant, or undefined once it is gone. */
  topOf(id: number, target: THREE.Vector3): THREE.Vector3 | undefined;
  /** The ground, or the water where that is higher. */
  heightAt(x: number, z: number): number;
}

interface Firefly {
  random: Random;
  /** The plant it stays with, and where it waits beside it. */
  plant: number | undefined;
  beside: THREE.Vector3;
  sway: { x: number; y: number; z: number };
  age: number;
  /** When it lights up, and when it is dark again. */
  from: number;
  to: number;
  glow: number;
}

/**
 * How far along a flight it glows and how far it has wandered. It drifts in,
 * rests in the middle and drifts off.
 */
export function flight(part: number): { glow: number; away: number } {
  if (part <= 0 || part >= 1) return { glow: 0, away: 1 };
  const smooth = (t: number) => {
    const c = Math.min(Math.max(t, 0), 1);
    return c * c * (3 - 2 * c);
  };
  const near = smooth(part / 0.4) * smooth((1 - part) / 0.4);
  return { glow: smooth(part / 0.18) * smooth((1 - part) / 0.25), away: 1 - near };
}

/**
 * A few fireflies near the plants. Each is a point with a soft halo and lights
 * nothing around it. The specks of a landscape drift anywhere, while these
 * belong to a plant and come and go one by one, so they are drawn on their own.
 */
export function createFireflies(vessel: Vessel, seed: number, garden: Garden, still = false): Fireflies {
  const flies = Array.from({ length: MOST_FIREFLIES }, (_, i): Firefly => {
    const random = createRandom(seed + i * 7919);
    return { random, plant: undefined, beside: new THREE.Vector3(), sway: { x: 0, y: 0, z: 0 }, age: 0, from: 0, to: 0, glow: 0 };
  });
  const positions = new THREE.BufferAttribute(new Float32Array(MOST_FIREFLIES * 3), 3);
  const glows = new THREE.BufferAttribute(new Float32Array(MOST_FIREFLIES), 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("glow", glows);
  const points = new THREE.Points(geometry, createMaterial());
  points.frustumCulled = false;
  points.visible = false;
  // Behind the glass, and in front of water and mist.
  points.renderOrder = 9;
  points.onBeforeRender = (renderer) => {
    // The mirror in the water is a smaller picture.
    points.material.uniforms.height!.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
  };

  const between = (random: Random, { shortest, longest }: typeof FLIGHT) => shortest + random() * (longest - shortest);

  /** Picks a plant and a way to fly. The first flights are spread out, so that they do not all start together. */
  const begin = (fly: Firefly, plants: readonly number[], first: boolean) => {
    const { random } = fly;
    fly.plant = plants[Math.floor(random() * plants.length)];
    const angle = random() * Math.PI * 2;
    const reach = 0.08 + random() * 0.3;
    fly.beside.set(Math.cos(angle) * reach, -0.12 + random() * 0.4, Math.sin(angle) * reach);
    fly.sway = { x: random() * 6.3, y: random() * 6.3, z: random() * 6.3 };
    fly.from = between(random, DARK);
    fly.to = fly.from + between(random, FLIGHT);
    fly.age = first ? random() * fly.to : 0;
  };

  const top = new THREE.Vector3();
  const place = (i: number, fly: Firefly, away: number) => {
    if (fly.plant === undefined || !garden.topOf(fly.plant, top)) return false;
    const { age, sway } = fly;
    const wander = 0.03 + away * 0.3;
    let x = top.x + fly.beside.x + Math.sin(age * 0.55 + sway.x) * wander;
    let z = top.z + fly.beside.z + Math.sin(age * 0.43 + sway.z) * wander;
    let y = top.y + fly.beside.y + Math.sin(age * 0.7 + sway.y) * wander * 0.6;
    const highest = Math.min(vessel.shoulder, vessel.rim - CLEAR);
    [x, z] = pullIn(vessel, x, z, Math.max(innerRadiusAt(vessel, Math.min(y, highest)) - CLEAR, 0.1));
    y = Math.min(Math.max(y, garden.heightAt(x, z) + CLEAR), highest);
    positions.setXYZ(i, x, y, z);
    return true;
  };

  let out = false;
  return {
    points,
    get out() {
      return out && !still;
    },
    step(plants, night, seconds) {
      // Two to a plant, so that a jar with a single fern is not swarmed.
      const count = Math.min(MOST_FIREFLIES, plants.length * 2);
      const dark = Math.min(Math.max((night - 0.4) / 0.5, 0), 1);
      out = false;
      flies.forEach((fly, i) => {
        const wanted = dark > 0 && i < count;
        if (fly.plant === undefined || (fly.age >= fly.to && fly.glow < 0.01)) {
          if (!wanted) return glows.setX(i, (fly.glow = 0));
          begin(fly, plants, fly.plant === undefined);
        }
        // Prefers-reduced-motion leaves half of them where they rest, softly lit.
        if (still) fly.age = i % 2 ? fly.to : (fly.from + fly.to) / 2;
        else fly.age += seconds;
        const { glow, away } = flight((fly.age - fly.from) / (fly.to - fly.from));
        const there = place(i, fly, still ? 0 : away);
        const pulse = still ? 0.8 : 0.78 + 0.22 * Math.sin(fly.age * 2.1 + fly.sway.x);
        const target = wanted && there ? glow * pulse * dark : 0;
        fly.glow = still ? target : fly.glow + (target - fly.glow) * (1 - Math.exp(-DIM * seconds));
        if (!there && fly.glow < 0.01) fly.plant = undefined;
        if (fly.glow > 0.004 || wanted) out = true;
        glows.setX(i, fly.glow);
      });
      points.visible = out;
      positions.needsUpdate = glows.needsUpdate = true;
    },
  };
}

function createMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { height: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float glow;
      uniform float height;
      varying float bright;
      void main() {
        vec4 seen = modelViewMatrix * vec4(position, 1.0);
        bright = glow;
        gl_Position = projectionMatrix * seen;
        gl_PointSize = 0.34 * height * 0.5 * projectionMatrix[1][1] / -seen.z;
      }`,
    fragmentShader: /* glsl */ `
      varying float bright;
      void main() {
        float away = length(gl_PointCoord - 0.5) * 2.0;
        if (away > 1.0 || bright <= 0.0) discard;
        // A small warm heart in a wide, faint halo.
        float edge = 1.0 - away;
        float heart = exp(-away * away * 260.0);
        float halo = 0.42 * exp(-away * away * 26.0) + 0.16 * edge * edge;
        vec3 color = vec3(1.0, 0.86, 0.42) * halo + vec3(1.0, 0.96, 0.72) * heart;
        gl_FragColor = vec4(color * bright, 1.0);
      }`,
  });
}
