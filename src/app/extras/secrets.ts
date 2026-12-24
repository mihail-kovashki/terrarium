import * as THREE from "three";
import { askCalm } from "../../render/calm";
import { createGlow } from "../../render/glow";
import { MATERIALS, setShape } from "../../render/shape";
import { isDark } from "../../render/stage";
import { createRandom } from "../../sim/random";
import { deepVisitor, farLight, footprints, inBed, isShower, ringClosed, shootingStar, smoking, spawning, tentLight } from "../../sim/secrets";
import { soilHeight } from "../../sim/soil";
import { SPECIES } from "../../sim/species";
import { innerRadiusAt } from "../../sim/vessel";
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
  ["island-above", someoneLivesThere],
  ["aurora-camp", awakeInTheTent],
  ["winter-garden", somebodyCame],
]);

/** Where a place in the sky is on the screen now: around the jar, as a part of a whole turn, and up the screen, as `render/sky.ts` counts them. */
function onSky(target: THREE.Vector2, { position: { x, y, z } }: THREE.Camera, wideness: number, turn: number, up: number): void {
  const lifted = (Math.atan2(y - 1.15, Math.hypot(x, z)) - 0.35) * 0.9;
  let across = turn - turnOf(x, z);
  across -= Math.round(across);
  target.set((across / 0.16 / wideness) * 2, (up + lifted) * 2 - 1);
}
const turnOf = (x: number, z: number): number => Math.atan2(x, z) / -(Math.PI * 2);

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
    onSky(uniforms.place.value, camera, size.x / size.y, ACROSS * 0.16 - 0.45 / (Math.PI * 2), UP);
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

/** The top of the chimney, from the foot of the house. */
const CHIMNEY = [0.054, 0.612, -0.045] as const;
const PUFFS = 22;
/** A puff is gone after so many seconds, and has risen so far. */
const PUFF = { lasts: 6.5, rises: 0.5 };

/** Someone has a home on the small island. In the morning the chimney smokes, and at night the window goes dark. */
function someoneLivesThere({ state, scene, items, hour }: Game): Extra {
  const still = askCalm();
  const places = new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3);
  const ages = new THREE.BufferAttribute(new Float32Array(PUFFS), 1);
  const geometry = new THREE.BufferGeometry().setAttribute("position", places).setAttribute("age", ages);
  const uniforms = { height: { value: 1 }, size: { value: 1 }, amount: { value: 0 } };
  const smoke = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float age;
        uniform float height;
        uniform float size;
        uniform float amount;
        varying float shown;
        void main() {
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          shown = smoothstep(0.0, 0.1, age) * pow(1.0 - age, 1.4) * amount;
          gl_Position = projectionMatrix * seen;
          gl_PointSize = size * (0.06 + 0.2 * age) * height * 0.5 * projectionMatrix[1][1] / -seen.z;
        }`,
      fragmentShader: /* glsl */ `
        varying float shown;
        void main() {
          float away = length(gl_PointCoord - 0.5) * 2.0;
          float soft = 1.0 - smoothstep(0.0, 1.0, away);
          // A little darker than the pale morning sky behind it.
          gl_FragColor = vec4(vec3(0.66, 0.65, 0.69), soft * shown * 0.6);
        }`,
    }),
  );
  smoke.frustumCulled = false;
  smoke.renderOrder = 9;
  smoke.visible = false;
  smoke.onBeforeRender = (renderer) => void (uniforms.height.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height);
  scene.add(smoke);
  const top = new THREE.Vector3();
  let time = 0;
  let dark = false;
  return {
    step({ seconds, quiet, watching }) {
      const amount = watching ? 0 : smoking(hour());
      const sleeps = !watching && inBed(hour());
      const was = smoke.visible;
      const wasDark = dark;
      dark = sleeps;
      smoke.visible = false;
      // Most of the day there is nothing to look for.
      if (amount === 0 && !sleeps && !was && !wasDark) return RESTS;
      const houses = new Set(state.items.filter(({ model }) => model?.startsWith("ornament-cottage")).map(({ id }) => id));
      const smokes = state.items.find(({ model }) => model === "ornament-cottage-thatched")?.id;
      for (const mesh of items.group.children) {
        const id = mesh.userData.id as number;
        if (!houses.has(id)) continue;
        // `render/lamps.ts` leaves these out.
        mesh.userData.asleep = sleeps;
        if (id !== smokes || amount === 0) continue;
        top.set(...CHIMNEY).applyMatrix4(mesh.matrixWorld);
        uniforms.size.value = mesh.scale.y;
        smoke.visible = true;
      }
      if (!smoke.visible) return was || sleeps !== wasDark ? NOW : RESTS;
      if (!still.matches) time += seconds;
      uniforms.amount.value = amount;
      const size = uniforms.size.value;
      for (let i = 0; i < PUFFS; i++) {
        const age = (time / PUFF.lasts + i / PUFFS) % 1;
        // It leans more the higher it is, where the wind can reach it, and wavers a little.
        const lean = 0.3 * age * age;
        const waver = 0.05 * age * Math.sin(age * 7 - time * 0.5 + i * 0.4);
        places.setXYZ(i, top.x + (lean + waver) * size, top.y + PUFF.rises * age * (1 - 0.25 * age) * size, top.z + (0.4 * lean - waver) * size);
        ages.setX(i, age);
      }
      places.needsUpdate = ages.needsUpdate = true;
      return still.matches || quiet > ASLEEP_MS ? RESTS : SLOWLY_MS;
    },
  };
}

/** Now and then a star falls, and long after midnight somebody in the tent still has a light on. */
function awakeInTheTent({ state, scene, camera, items, hour }: Game): Extra {
  const still = askCalm();
  const uniforms = { head: { value: new THREE.Vector2() }, tail: { value: new THREE.Vector2() }, wideness: { value: 1 }, bright: { value: 0 } };
  const star = new THREE.Mesh(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0]), 3)),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform vec2 head;
        uniform vec2 tail;
        uniform float wideness;
        varying vec2 at;
        void main() {
          at = position.xy;
          vec2 along = normalize((head - tail) * vec2(wideness, 1.0));
          vec2 aside = vec2(-along.y / wideness, along.x) * 0.007;
          gl_Position = vec4(mix(tail, head, at.x) + aside * at.y, 0.999, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float bright;
        varying vec2 at;
        void main() {
          // Thin and faint behind, and brightest just before its head.
          float thin = mix(0.12, 0.42, at.x);
          float light = exp(-at.y * at.y / (thin * thin)) * at.x * at.x * smoothstep(1.0, 0.985, at.x);
          gl_FragColor = vec4(vec3(0.88, 0.95, 1.0) * light * bright, 1.0);
        }`,
    }),
  );
  star.frustumCulled = false;
  // Right after the sky, and behind everything else.
  star.renderOrder = -9;
  star.visible = false;
  let falls: ReturnType<typeof shootingStar>;
  /** Which way the player looked when it began to fall. */
  let facing = 0;
  const size = new THREE.Vector2();
  star.onBeforeRender = (renderer, _scene, seenBy) => {
    const target = renderer.getRenderTarget();
    if (target) size.set(target.width, target.height);
    else renderer.getDrawingBufferSize(size);
    const wideness = size.x / size.y;
    const { part, where: [side, high, slant] } = falls!;
    // Always somewhere in view, and never behind the mountains.
    const [x, y] = [(side - 0.5) * 0.7 * Math.min(wideness, 1.6), 0.8 + 0.14 * high];
    const way = side < 0.5 ? 1 : -1;
    const place = (put: THREE.Vector2, along: number) => onSky(put, seenBy, wideness, facing + (x + way * along * 0.34) * 0.16, y - along * (0.1 + 0.1 * slant));
    place(uniforms.head.value, part);
    place(uniforms.tail.value, Math.max(part - 0.5, 0) - 0.02);
    uniforms.wideness.value = wideness;
    uniforms.bright.value = Math.min(part / 0.2, (1 - part) / 0.45, 1) * 0.9;
  };

  const warmth = { value: 0 };
  const glow = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.ShaderMaterial({
      uniforms: { warmth },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
      vertexShader: /* glsl */ `
        varying vec3 at;
        void main() {
          at = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 at;
        uniform float warmth;
        void main() {
          // A small lamp stands on the floor inside. The poles and pegs outside get nothing of it.
          vec3 from = at - vec3(0.0, 0.09, 0.0);
          float light = exp(-dot(from, from) * 13.0) * smoothstep(0.24, 0.15, abs(at.x));
          gl_FragColor = vec4(vec3(1.0, 0.44, 0.13) * light * warmth, 1.0);
        }`,
    }),
  );
  glow.visible = false;
  glow.matrixAutoUpdate = false;
  glow.renderOrder = 1;
  scene.add(star, glow);
  return {
    step({ quiet, watching }) {
      const wasFalling = star.visible;
      const date = new Date();
      falls = watching || still.matches ? undefined : shootingStar(date.getTime(), isShower(date.getMonth() + 1, date.getDate()));
      star.visible = falls !== undefined;
      if (star.visible && !wasFalling) facing = turnOf(camera.position.x, camera.position.z);

      const before = glow.visible ? warmth.value : 0;
      const warm = watching ? 0 : tentLight(hour());
      const tent = warm > 0 ? state.items.find(({ model }) => model?.startsWith("ornament-tent"))?.id : undefined;
      const mesh = tent === undefined ? undefined : (items.group.children.find((child) => child.userData.id === tent) as THREE.Mesh | undefined);
      glow.visible = mesh !== undefined;
      warmth.value = warm * 0.65;
      if (mesh) {
        glow.geometry = mesh.geometry;
        glow.matrix.copy(mesh.matrixWorld);
        glow.matrixWorldNeedsUpdate = true;
      }
      if (star.visible || wasFalling) return NOW;
      return (glow.visible ? warmth.value : 0) === before ? RESTS : quiet > ASLEEP_MS ? RESTS : SLOWLY_MS;
    },
  };
}

/** From the middle of the greenhouse to just before its door, in its own size. */
const DOOR = 0.19;
/** How far apart two steps are, and how far each foot is from the middle of the way. */
const STEP = { long: 0.07, aside: 0.02 };
const PRINT = { long: 0.027, wide: 0.0155 };
const MOST_PRINTS = 40;

/** On some mornings footprints lead through the snow to the door of the greenhouse, and none lead back. */
function somebodyCame({ state, scene, items, hour }: Game): Extra {
  const places = new THREE.BufferAttribute(new Float32Array(MOST_PRINTS * 4 * 3), 3);
  const corners = new THREE.BufferAttribute(new Float32Array(MOST_PRINTS * 4 * 2), 2);
  const geometry = new THREE.BufferGeometry().setAttribute("position", places).setAttribute("corner", corners);
  geometry.setIndex(Array.from({ length: MOST_PRINTS }, (_, i) => [0, 1, 2, 2, 1, 3].map((corner) => i * 4 + corner)).flat());
  const clear = { value: 0 };
  const prints = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { clear },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
      vertexShader: /* glsl */ `
        attribute vec2 corner;
        varying vec2 at;
        void main() {
          at = corner;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        uniform float clear;
        void main() {
          // A sole in front and a smaller heel behind it, so that it says which way they went.
          float sole = length((at - vec2(0.0, 0.3)) / vec2(0.78, 0.62));
          float heel = length((at + vec2(0.0, 0.62)) / vec2(0.56, 0.32));
          float deep = smoothstep(1.0, 0.7, min(sole, heel));
          gl_FragColor = vec4(vec3(0.13, 0.18, 0.36), deep * clear * 0.62);
        }`,
    }),
  );
  prints.frustumCulled = false;
  prints.renderOrder = 1;
  prints.visible = false;
  scene.add(prints);

  /** Lays the way from the glass to the door over the ground as it is now. */
  const lay = (house: THREE.Object3D) => {
    const { vessel } = state.soil;
    const out = new THREE.Vector3(0, 0, 1).applyQuaternion(house.quaternion);
    const from = { x: house.position.x + out.x * DOOR * house.scale.z, z: house.position.z + out.z * DOOR * house.scale.z };
    const others = state.items.filter(({ id }) => id !== house.userData.id);
    let laid = 0;
    for (let i = 0; laid < MOST_PRINTS; i++) {
      const along = i * STEP.long;
      // They came in a slight bend.
      const bend = 0.16 * Math.sin(along * 2.6);
      const slope = 0.16 * 2.6 * Math.cos(along * 2.6);
      const x = from.x + out.x * along + out.z * bend;
      const z = from.z + out.z * along - out.x * bend;
      if (Math.hypot(x, z) > innerRadiusAt(vessel, soilHeight(state.soil, x, z)) - 0.05) break;
      if (others.some((item) => Math.hypot(item.x - x, item.z - z) < 0.09)) continue;
      // Towards the door, and to its right.
      const long = Math.hypot(1, slope);
      const [tx, tz] = [-(out.x + out.z * slope) / long, -(out.z - out.x * slope) / long];
      const foot = i % 2 ? 1 : -1;
      for (let corner = 0; corner < 4; corner++) {
        const [a, b] = [corner % 2 ? 1 : -1, corner < 2 ? -1 : 1];
        const side = foot * STEP.aside + a * PRINT.wide;
        const px = x - tz * side + tx * b * PRINT.long;
        const pz = z + tx * side + tz * b * PRINT.long;
        places.setXYZ(laid * 4 + corner, px, soilHeight(state.soil, px, pz) + 0.002, pz);
        corners.setXY(laid * 4 + corner, a, b);
      }
      laid++;
    }
    places.needsUpdate = corners.needsUpdate = true;
    geometry.setDrawRange(0, laid * 6);
  };
  /** How everything stood when the way was laid. */
  let stood = "";
  return {
    ground: () => void (stood = ""),
    step({ watching, busy }) {
      const now = new Date();
      const shows = watching ? 0 : footprints(Math.floor((now.getTime() / 60_000 - now.getTimezoneOffset()) / 1440), hour());
      const was = prints.visible ? clear.value : 0;
      prints.visible = false;
      if (shows > 0) {
        const id = state.items.find(({ model }) => model?.startsWith("ornament-greenhouse"))?.id;
        const house = id === undefined ? undefined : items.group.children.find((child) => child.userData.id === id);
        prints.visible = house !== undefined;
        const stands = busy ? "" : state.items.map(({ id, x, z, turn }) => `${id} ${x} ${z} ${turn}`).join();
        if (house && (busy || stands !== stood)) {
          stood = stands;
          lay(house);
        }
      }
      clear.value = shows;
      return Math.abs((prints.visible ? shows : 0) - was) < 0.002 ? RESTS : NOW;
    },
  };
}
