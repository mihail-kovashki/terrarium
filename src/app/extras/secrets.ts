import * as THREE from "three";
import { askCalm } from "../../render/calm";
import { createGlow } from "../../render/glow";
import { MATERIALS, setShape } from "../../render/shape";
import { isDark } from "../../render/stage";
import { createRandom } from "../../sim/random";
import { deepVisitor, farLight, ringClosed, spawning } from "../../sim/secrets";
import { soilHeight } from "../../sim/soil";
import { SPECIES } from "../../sim/species";
import { placeIn } from "../../sim/terrain";
import type { Game } from "../game";
import { NOW, RESTS, type Extra } from "./extra";

/** Slow things need no more than about 30 pictures a second. */
const SLOWLY_MS = 32;
/** Once nobody has touched the page for so long, nothing here wakes the graphics card any more. */
const ASLEEP_MS = 600_000;

/**
 * What only shows to those who stay or come back. SPOILERS: docs/SECRETS.md.
 * Each belongs to one landscape by its name, and in every other jar nothing is
 * made at all. Whatever the player built or dug away there is respected.
 */
export const SECRETS: ReadonlyMap<string, (game: Game) => Extra> = new Map([
  ["blue-hole", fromTheDeep],
  ["lighthouse-dusk", theOtherLight],
  ["fairy-ring", theRingCloses],
  ["blue-reef", nightOfTheCorals],
]);

/** Something wide and flat that glows faintly comes up in the deep hole, turns once, and sinks. */
function fromTheDeep({ state, scene, items, hour }: Game): Extra {
  const still = askCalm();
  const { x, z } = placeIn(state.soil.vessel, 0.04, 0.02);
  const uniforms = { near: { value: 0 }, beat: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform float near;
      uniform float beat;
      void main() {
        float out_ = abs(at.x);
        // Its wings bend as they beat, the tips later than the rest.
        float y = at.y - 0.14 * out_ * sin(beat - out_ * 1.6);
        float front = 0.46 - 0.62 * pow(out_, 1.5);
        float back = -0.34 * pow(max(1.0 - out_, 0.0), 0.7);
        // The deeper it is, the softer its edge.
        float soft = mix(0.34, 0.07, near);
        float body = smoothstep(-soft, soft, front - y) * smoothstep(-soft, soft, y - back) * smoothstep(1.0, 0.72, out_);
        float tail = smoothstep(0.035 + soft * 0.3, 0.0, abs(at.x + 0.05 * sin(beat * 0.5 + at.y * 4.0))) * smoothstep(-0.95, -0.4, at.y) * step(at.y, 0.0);
        // Two rows of spots along its back.
        float spots = smoothstep(0.05, 0.0, abs(out_ - 0.17 - 0.1 * (0.4 - y))) * pow(0.5 + 0.5 * cos(y * 34.0), 3.0) * step(back, y) * step(y, 0.34);
        float light = max(body * 0.34, tail * 0.24) + spots * 0.6 * near;
        gl_FragColor = vec4(vec3(0.3, 0.86, 0.95) * light * near, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36).rotateX(-Math.PI / 2), material);
  // On the water, which hides what is really below it.
  mesh.renderOrder = 6;
  mesh.visible = false;
  scene.add(mesh);
  return {
    step({ quiet, watching }) {
      const { near, round } = deepVisitor(Date.now(), hour());
      const { water } = items;
      const deep = water !== undefined && water - soilHeight(state.soil, x, z) > 0.2;
      const was = mesh.visible;
      mesh.visible = near > 0 && deep && !watching;
      if (!mesh.visible) return was ? NOW : RESTS;
      const angle = still.matches ? 0 : round * Math.PI * 2;
      const wide = still.matches ? 0 : 0.1;
      mesh.position.set(x + Math.cos(angle) * wide, water! + 0.004, z - Math.sin(angle) * wide);
      mesh.rotation.y = angle;
      uniforms.near.value = near;
      uniforms.beat.value = still.matches ? 0 : round * 58;
      return quiet > ASLEEP_MS ? RESTS : SLOWLY_MS;
    },
  };
}

/** Far out on the horizon another lighthouse answers, as long as there is one in the jar to answer. */
function theOtherLight({ state, scene, hour }: Game): Extra {
  const still = askCalm();
  /** Around the jar and up the screen, as the sky counts them in `render/sky.ts`. */
  const [ACROSS, UP] = [-0.46, 0.436];
  const uniforms = { place: { value: new THREE.Vector2() }, bright: { value: 0 }, size: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform vec2 place;
      uniform float size;
      void main() {
        gl_Position = vec4(place, 0.999, 1.0);
        gl_PointSize = size;
      }`,
    fragmentShader: /* glsl */ `
      uniform float bright;
      void main() {
        vec2 at = gl_PointCoord * 2.0 - 1.0;
        float away = length(at);
        // A point, a small glow, and a faint streak along the horizon.
        float light = exp(-away * away * 90.0) + 0.28 * exp(-away * away * 14.0) + 0.3 * exp(-at.y * at.y * 900.0) * exp(-at.x * at.x * 6.0);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.58) * light * smoothstep(1.0, 0.7, away) * bright, 1.0);
      }`,
  });
  const geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
  const point = new THREE.Points(geometry, material);
  point.frustumCulled = false;
  // Right after the sky, and behind everything else.
  point.renderOrder = -9;
  point.visible = false;
  const size = new THREE.Vector2();
  point.onBeforeRender = (renderer, _scene, camera) => {
    const target = renderer.getRenderTarget();
    if (target) size.set(target.width, target.height);
    else renderer.getDrawingBufferSize(size);
    const { x, y, z } = camera.position;
    const turn = Math.atan2(x, z) / -(Math.PI * 2);
    const lifted = (Math.atan2(y - 1.15, Math.hypot(x, z)) - 0.35) * 0.9;
    let across = ACROSS * 0.16 - 0.45 / (Math.PI * 2) - turn;
    across -= Math.round(across);
    uniforms.place.value.set((across / 0.16 / (size.x / size.y)) * 2, (UP + lifted) * 2 - 1);
    uniforms.size.value = size.y * 0.05;
  };
  scene.add(point);
  return {
    step({ quiet, watching }) {
      // Without motion it stays lit softly instead of flashing.
      const bright = still.matches ? (farLight(350, hour()) > 0 ? 0.4 : 0) : farLight(Date.now(), hour());
      const was = uniforms.bright.value;
      const calls = bright > 0 && !watching && state.items.some(({ model }) => model === "ornament-lighthouse-standing");
      uniforms.bright.value = calls ? bright : 0;
      point.visible = uniforms.bright.value > 0;
      return uniforms.bright.value === was ? RESTS : quiet > ASLEEP_MS ? RESTS : SLOWLY_MS;
    },
  };
}

/** Where the toadstools of the ring stand, as in the landscape's picture. The first of them is the gap. */
const RING = Array.from({ length: 9 }, (_, i) => {
  const angle = (2 * Math.PI * (i + 2)) / 9 + 0.2;
  return { x: 0.6 * Math.cos(angle), z: 0.6 * Math.sin(angle) };
});
/** A toadstool this near still counts as part of the ring. */
const NEAR = 0.16;

/** After a week one more toadstool closes the ring, and from then on its middle glows brighter at night. */
function theRingCloses({ state, scene, look }: Game): Extra {
  const [gap, ...others] = RING.map(({ x, z }) => placeIn(state.soil.vessel, x, z)) as [{ x: number; z: number }, ...{ x: number; z: number }[]];
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), MATERIALS.plain);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  const { points, positions, glows } = createGlow(1, { halo: [0.24, 0.85, 0.75], heart: [0, 0, 0], size: 1.5 });
  points.visible = false;
  scene.add(mesh, points);
  let shown = -1;
  let glow = -1;
  return {
    step({ watching }) {
      const grown = ringClosed(state.age);
      if (grown === 0) return RESTS;
      const isNear = (to: { x: number; z: number }) => (item: { x: number; z: number }) => Math.hypot(item.x - to.x, item.z - to.z) < NEAR;
      const toadstools = state.items.filter(({ kind }) => kind === "toadstool");
      // It is the player's ring. Where it was taken apart, or something else stands in the gap, there is nothing to close.
      const whole = !watching && others.filter((place) => toadstools.some(isNear(place))).length >= 7 && !state.items.some(isNear(gap));
      const middle = state.items.find((item) => item.kind === "glowcap" && Math.hypot(item.x, item.z) < NEAR);
      const bright = whole && grown === 1 && middle && isDark(look()) ? 0.8 : 0;
      if (whole === mesh.visible && (!whole || Math.abs(grown - shown) < 0.02) && bright === glow) return RESTS;
      mesh.visible = whole;
      if (whole && Math.abs(grown - shown) >= 0.02) {
        shown = grown;
        setShape(mesh.geometry, SPECIES.get("toadstool")!.grow(state.seed + 9, 0.12 + 0.8 * grown, 0));
        mesh.position.set(gap.x, soilHeight(state.soil, gap.x, gap.z), gap.z);
      }
      glow = bright;
      points.visible = bright > 0;
      if (middle) positions.setXYZ(0, middle.x, soilHeight(state.soil, middle.x, middle.z) + 0.24, middle.z);
      glows.setX(0, bright);
      positions.needsUpdate = glows.needsUpdate = true;
      return NOW;
    },
  };
}

const EGGS = 90;

/** In the nights after the full moon the corals let go of their eggs, all together, as on a real reef. */
function nightOfTheCorals({ state, scene, items, hour }: Game): Extra {
  const still = askCalm();
  const random = createRandom(state.seed + 41);
  const eggs = Array.from({ length: EGGS }, () => ({
    from: random(), late: random(), quick: 0.05 + random() * 0.05, out: random() * 6.3, wide: 0.02 + random() * 0.09, sway: random() * 6.3,
  }));
  const { points, positions, glows } = createGlow(EGGS, { halo: [1, 0.42, 0.5], heart: [1, 0.78, 0.76], size: 0.085 });
  points.visible = false;
  scene.add(points);
  let time = 0;
  const top = new THREE.Vector3();
  return {
    step({ seconds, quiet, watching }) {
      const part = watching ? 0 : spawning(Date.now(), hour());
      const corals = part > 0 ? state.items.filter(({ kind }) => kind === "coral" || kind === "brain-coral") : [];
      const { water } = items;
      const was = points.visible;
      points.visible = corals.length > 0 && water !== undefined;
      if (!points.visible) return was ? NOW : RESTS;
      if (!still.matches) time += seconds;
      eggs.forEach((egg, i) => {
        const coral = corals[Math.floor(egg.from * corals.length)]!;
        const from = items.topOf(coral.id, top);
        const height = from ? water! - 0.03 - from.y : 0;
        if (!from || height <= 0.05 || egg.late > part) return void glows.setX(i, 0);
        const rises = height / egg.quick;
        const now = (time / rises + egg.late) % 1;
        const drift = egg.wide * (0.3 + now * 1.6);
        positions.setXYZ(
          i,
          from.x + Math.cos(egg.out) * drift + 0.012 * Math.sin(time * 0.7 + egg.sway),
          from.y - 0.04 + now * height,
          from.z + Math.sin(egg.out) * drift + 0.012 * Math.cos(time * 0.6 + egg.sway),
        );
        glows.setX(i, Math.min(now / 0.08, (1 - now) / 0.12, 1) * 0.95);
      });
      positions.needsUpdate = glows.needsUpdate = true;
      return still.matches || quiet > ASLEEP_MS ? RESTS : SLOWLY_MS;
    },
  };
}
