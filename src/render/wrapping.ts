import * as THREE from "three";
import { createRandom, deriveSeed } from "../sim/random";
import type { Vessel } from "../sim/vessel";

/** Cloth and print. Muted, so that the jar stays the most colourful thing. */
const CLOTHS = [
  ["#5b6f8f", "#e9e2d0"],
  ["#b4674a", "#f3e6d2"],
  ["#7d9070", "#f1ecd9"],
  ["#c79a4b", "#fbf3df"],
] as const;

const AROUND = 160;
const ALONG = 120;
/** How far the cloth stays off the glass. */
const OFF = 0.045;
/** How long the ears are. */
const EAR = 0.72;
/** How tightly it is tied. */
const TIED = 0.13;
/** Around the foot of the vessel, the cloth gathers in folds of this length. */
const FOLD = 0.6;
/** How steeply it goes up and down in them, in radians. The steeper, the smaller the heap. */
const STEEP = 1.92;
/** The hem, which lies flat on the table. */
const HEM = 0.34;
/** How long it takes to fall open, in seconds. */
const OPENS = 3.4;
/** How long the open cloth stays before it is taken away, and how long that takes. */
const STAYS = 5;
const LEAVES = 1.6;

export interface Wrapping {
  group: THREE.Group;
  /** How high it stands, with its ears. */
  height: number;
  /** Unties it. With `atOnce`, it lies open without a movement. */
  open(atOnce: boolean): void;
  /** Moves on, and returns whether anything moved. */
  step(seconds: number): boolean;
}

interface Bend {
  /** How far along the cloth from its middle. */
  s: number;
  /** Which way it goes there: 0 is outwards along the table, a quarter turn is up. */
  angle: number;
}

/**
 * A square cloth around a vessel, tied over its top so that the four corners
 * stand up like ears. It is one sheet with a bend at every point along the way
 * from its middle outwards. Opening it only changes those bends, from the edge
 * inwards, so the cloth never stretches. The sack opens, slides down, and gathers around the foot.
 */
export function createWrapping(vessel: Vessel, seed: number): Wrapping {
  const random = createRandom(deriveSeed(seed, 0x71f7));
  const [cloth, print] = CLOTHS[Math.floor(random() * CLOTHS.length)]!;
  const table = -(vessel.base ?? 0);

  // A long vessel has a way of its own in every direction.
  const round = vessel.core.x === 0 && vessel.core.z === 0;
  const same = round ? wayUp(vessel, table, 0) : undefined;
  const ways = Array.from({ length: AROUND + 1 }, (_, i) => same ?? wayUp(vessel, table, wallAt(vessel, (i / AROUND) * Math.PI * 2)));
  const bends = ways.map(bendsOf);

  const flat = new Float32Array((AROUND + 1) * (ALONG + 1) * 2);
  const geometry = new THREE.BufferGeometry();
  const places = new THREE.BufferAttribute(new Float32Array((AROUND + 1) * (ALONG + 1) * 3), 3);
  places.setUsage(THREE.DynamicDrawUsage);
  const index: number[] = [];
  const lengths = new Float32Array(AROUND + 1);
  for (let i = 0; i <= AROUND; i++) {
    const turn = (i / AROUND) * Math.PI * 2;
    // The middle of each side just reaches past the knot, and the corners stand up as ears.
    lengths[i] = bends[i]!.at(-1)!.s + 0.1 + EAR * Math.abs(Math.sin(2 * turn)) ** 3;
    for (let j = 0; j <= ALONG; j++) {
      const at = (i * (ALONG + 1) + j) * 2;
      const s = (j / ALONG) * lengths[i]!;
      flat[at] = (Math.cos(turn) * s) / 1.5;
      flat[at + 1] = (Math.sin(turn) * s) / 1.5;
      if (i < AROUND && j < ALONG) {
        const a = i * (ALONG + 1) + j;
        const b = a + ALONG + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  geometry.setAttribute("position", places);
  geometry.setAttribute("uv", new THREE.BufferAttribute(flat, 2));
  geometry.setIndex(index);

  const material = new THREE.MeshStandardMaterial({ map: printed(cloth, print), roughness: 0.92, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(geometry, material);
  sheet.castShadow = true;
  sheet.frustumCulled = false;

  const knot = createKnot(cloth);
  const top = ways[0]!.at(-1)!;
  knot.position.y = top.y;
  const group = new THREE.Group();
  group.add(sheet, knot);

  const folds = 17 + Math.floor(random() * 5);
  const shift = random() * 6;

  /** Lays every point of the cloth where it is once `gone` of the opening has passed. */
  const lay = (gone: number) => {
    for (let i = 0; i <= AROUND; i++) {
      const turn = (i / AROUND) * Math.PI * 2;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const length = lengths[i]!;
      // Corners fall a little one after the other.
      const own = gone * 1.12 - 0.06 - 0.045 * Math.sin(turn + shift);
      const step = length / ALONG;
      const tiedAt = bends[i]!.at(-1)!.s;
      let [out, y] = [0, table];
      const crease = (0.7 + 0.5 * Math.sin(2 * turn + shift * 3)) * Math.cos(folds * turn + shift + 0.9 * Math.sin(3 * turn)) + 0.45 * Math.cos((folds * 2 - 3) * turn + shift * 2);
      const sway = Math.sin(3 * turn + shift);
      // Waves run on around the vessel, meet and part, so that none of them is a ring.
      const drift = 2.1 * Math.sin(2 * turn + shift) + 1.5 * Math.sin(3 * turn - shift * 2) + 0.8 * Math.sin(7 * turn + shift * 5);
      const slack = 0.78 + 0.22 * Math.sin(4 * turn + shift * 3);
      const under = ways[i]![1]!.r;
      for (let j = 0; j <= ALONG; j++) {
        const s = j * step;
        const far = s / length;
        // First the mouth opens. Then the cloth slides down, gathering from the foot upwards.
        const opens = smooth(own / 0.36 - (1 - far) * 0.25);
        const past = s - under;
        const lies = smooth((own - 0.24 - 0.5 * Math.max(past / (length - under), 0)) / 0.24);
        if (j > 0) {
          const wrapped = angleAt(bends[i]!, s - step / 2, tiedAt);
          // Open, it stands around the vessel like a sack, with its edge turned over.
          const stands = mix(Math.min(wrapped, Math.PI / 2 - 0.05), -0.9, smooth((far - 0.7) / 0.22));
          const inFolds = smooth((past - 0.04) / 0.3) * smooth((length - HEM - s) / 0.35);
          const heaped = STEEP * slack * inFolds * Math.sin((past / FOLD) * 2 * Math.PI + drift * smooth(past / 1.2));
          const angle = mix(mix(wrapped, stands, opens), heaped, lies);
          out += Math.cos(angle) * step;
          y += Math.sin(angle) * step;
          // The table stops it.
          if (y < table) y = table;
        }
        // Where the cloth goes around less than it is wide, it has to lie in folds.
        const spare = s > 0.01 ? THREE.MathUtils.clamp(1 - Math.max(out, 0) / s, 0, 1) : 0;
        const deep = spare * (1 - 0.55 * lies);
        const width = Math.max(out, 0.015);
        const radius = width + deep * crease * Math.min(0.028 + 0.03 * smooth((spare - 0.55) / 0.3), width * 0.3) + 0.012 * spare * sway;
        const at = i * (ALONG + 1) + j;
        // No fold is as high all the way around.
        const ridge = Math.cos(folds * turn + shift + 1.4 * Math.sin(2 * s + shift)) + 0.5 * Math.cos((folds + 6) * turn - 1.7 * s);
        const rumple = lies * smooth((past - 0.1) / 0.4) * smooth((length - s) / HEM) * Math.max(0.05 * ridge, table - y);
        places.setXYZ(at, cos * radius, y + 0.004 + rumple, sin * radius);
      }
    }
    places.needsUpdate = true;
    geometry.computeVertexNormals();
    // The seam where the way around begins and ends.
    const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
    for (let j = 0; j <= ALONG; j++) {
      const [a, b] = [j, AROUND * (ALONG + 1) + j];
      const normal = new THREE.Vector3(normals.getX(a) + normals.getX(b), normals.getY(a) + normals.getY(b), normals.getZ(a) + normals.getZ(b)).normalize();
      normals.setXYZ(a, normal.x, normal.y, normal.z);
      normals.setXYZ(b, normal.x, normal.y, normal.z);
    }
    // Tied up, its underside is on the outside, where it would lie in its own shadow. Lying down, the jar's shadow falls on it.
    sheet.receiveShadow = gone > 0.9;
    const loose = Math.min(gone / 0.16, 1);
    knot.scale.setScalar(1 + 0.5 * loose);
    knot.position.y = top.y + 0.1 * loose;
    knot.visible = loose < 1;
  };
  lay(0);

  let gone = 0;
  let opening = false;
  let lain = 0;
  return {
    group,
    height: top.y + EAR * 0.7,
    open(atOnce) {
      opening = true;
      if (atOnce) gone = 0.999;
    },
    step(seconds) {
      if (!opening || !group.visible) return false;
      if (gone < 1) {
        gone = Math.min(gone + seconds / OPENS, 1);
        lay(gone);
        return true;
      }
      // The table belongs to the jar again.
      lain += seconds;
      material.transparent = lain > STAYS;
      material.depthWrite = !material.transparent;
      material.opacity = 1 - smooth((lain - STAYS) / LEAVES);
      sheet.castShadow = false;
      if (lain > STAYS + LEAVES) {
        group.visible = false;
        geometry.dispose();
      }
      return true;
    },
  };
}

const smooth = (t: number) => THREE.MathUtils.smoothstep(t, 0, 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far out the straight part of a long vessel reaches in one direction, beyond its round corners. */
function wallAt({ core, innerRadius }: Vessel, turn: number): number {
  const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const inside = (far: number) => Math.hypot(Math.max(far * cos - core.x, 0), Math.max(far * sin - core.z, 0)) <= innerRadius;
  let [near, far] = [0, core.x + core.z + innerRadius];
  for (let i = 0; i < 24; i++) {
    const middle = (near + far) / 2;
    if (inside(middle)) near = middle;
    else far = middle;
  }
  return near - innerRadius;
}

/** The way the cloth takes from under the vessel up to the knot, as the distance from its middle and the height. */
function wayUp(vessel: Vessel, table: number, wall: number): { r: number; y: number }[] {
  const outer = vessel.outer.map(([r, y]) => ({ r: r + wall + OFF, y })).sort((a, b) => a.y - b.y);
  const widest = Math.max(...outer.map(({ r }) => r));
  const top = Math.max(...outer.map(({ y }) => y));
  const foot = { r: Math.max(...outer.filter(({ y }) => y < outer[0]!.y + 0.15).map(({ r }) => r)) };
  const way = [{ r: 0, y: table }, { r: Math.max(foot.r - 0.02, 0.1), y: table }];
  let r = foot.r;
  for (let y = table + 0.08; y < top; y += 0.08) {
    const here = Math.max(...outer.filter((one) => Math.abs(one.y - y) < 0.12).map((one) => one.r), 0);
    // Pulled tight, it goes straight past a waist.
    const above = Math.max(...outer.filter((one) => one.y > y).map((one) => one.r), 0);
    r = Math.min(Math.max(here, Math.min(r, above), r - 0.2), widest);
    way.push({ r, y });
  }
  // Over the rim and up to the knot.
  const from = way.at(-1)!;
  const rise = 0.2 + 0.32 * Math.min(from.r, 1.3);
  for (const t of [0.12, 0.3, 0.5, 0.7, 0.85, 1]) {
    way.push({ r: mix(from.r, TIED, Math.sin((t * Math.PI) / 2) ** 0.9), y: top + 0.03 + rise * t ** 1.7 });
  }
  return way;
}

/** The same way as bends along the cloth. */
function bendsOf(way: readonly { r: number; y: number }[]): Bend[] {
  const bends: Bend[] = [];
  let s = 0;
  for (let i = 1; i < way.length; i++) {
    const [dr, dy] = [way[i]!.r - way[i - 1]!.r, way[i]!.y - way[i - 1]!.y];
    const length = Math.hypot(dr, dy);
    const angle = Math.atan2(dy, dr);
    // Close together, so that a bend stays where it is and doesn't round off everything before and after it.
    const parts = Math.ceil(length / 0.05);
    for (let k = 0; k < parts; k++) bends.push({ s: s + ((k + 0.5) / parts) * length, angle });
    s += length;
  }
  bends.push({ s, angle: Math.PI / 2 });
  return bends;
}

/** Which way the wrapped cloth goes at a point. Past the knot, the ears lean outwards. */
function angleAt(bends: readonly Bend[], s: number, tiedAt: number): number {
  if (s >= tiedAt) return mix(Math.PI / 2, 0.35, smooth((s - tiedAt) / 0.75));
  let i = 0;
  while (i < bends.length - 1 && bends[i + 1]!.s < s) i++;
  const [a, b] = [bends[i]!, bends[Math.min(i + 1, bends.length - 1)]!];
  return mix(a.angle, b.angle, THREE.MathUtils.clamp((s - a.s) / (b.s - a.s || 1), 0, 1));
}

/** The band the ears come out of. */
function createKnot(cloth: string): THREE.Group {
  const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(cloth).multiplyScalar(0.82), roughness: 0.95 });
  const group = new THREE.Group();
  for (const [lean, size] of [[0.22, 1], [-0.2, 0.94]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(TIED + 0.02, 0.055, 12, 40).rotateX(Math.PI / 2), material);
    ring.rotation.z = lean;
    ring.scale.setScalar(size);
    ring.castShadow = true;
    group.add(ring);
  }
  return group;
}

/** Linen with a small sprig printed on it, over and over. */
function printed(cloth: string, print: string): THREE.Texture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = cloth;
  paint.fillRect(0, 0, size, size);
  // The threads.
  for (let i = 0; i < size; i += 2) {
    paint.fillStyle = `rgb(255 255 255 / ${0.03 + 0.04 * ((i * 7919) % 11) / 11})`;
    paint.fillRect(0, i, size, 1);
    paint.fillStyle = `rgb(0 0 0 / ${0.02 + 0.05 * ((i * 6101) % 13) / 13})`;
    paint.fillRect(i, 0, 1, size);
  }
  paint.fillStyle = print;
  paint.strokeStyle = print;
  paint.globalAlpha = 0.85;
  paint.lineWidth = 4;
  paint.lineCap = "round";
  for (const [x, y, turn] of [[128, 128, 0.3], [384, 384, -0.5]] as const) {
    paint.save();
    paint.translate(x, y);
    paint.rotate(turn);
    paint.beginPath();
    paint.moveTo(0, 44);
    paint.quadraticCurveTo(6, 0, 0, -44);
    paint.stroke();
    for (const [at, way] of [[24, 1], [4, -1], [-16, 1], [-34, -1]] as const) {
      paint.beginPath();
      paint.ellipse(way * 17, at - 8, 16, 7, -way * 0.6, 0, Math.PI * 2);
      paint.fill();
    }
    paint.restore();
  }
  for (const [x, y] of [[384, 128], [128, 384]] as const) {
    paint.beginPath();
    paint.arc(x, y, 7, 0, Math.PI * 2);
    paint.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
