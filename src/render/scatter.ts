import * as THREE from "three";
import { scatterOf } from "../scatters";
import { groundHeight, type Ground } from "../sim/ground";
import { createRandom, deriveSeed } from "../sim/random";
import type { Piece } from "../sim/scatter";

/** How long a new piece takes to fall, in milliseconds, and from how high. */
const FALL = 260;
const FROM = 0.22;

interface Batch {
  mesh: THREE.InstancedMesh;
  pieces: Piece[];
}

/** Draws everything strewn on the ground, each kind in one go. */
export function createScatterView() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true, side: THREE.DoubleSide });
  const batches = new Map<string, Batch>();
  const born = new WeakMap<Piece, number>();
  let shown: { pieces: readonly Piece[]; ground: Ground } | undefined;
  let landed = 0;

  const batchFor = (what: string, count: number): Batch => {
    const old = batches.get(what);
    if (old && old.mesh.instanceMatrix.count >= count) return old;
    if (old) {
      group.remove(old.mesh);
      old.mesh.dispose();
    }
    const room = Math.max(64, 2 ** Math.ceil(Math.log2(count)));
    const mesh = new THREE.InstancedMesh(old?.mesh.geometry ?? shapeOf(what), material, room);
    mesh.castShadow = mesh.receiveShadow = true;
    // The pieces are all over the jar, so there is nothing to gain from checking.
    mesh.frustumCulled = false;
    group.add(mesh);
    const batch = { mesh, pieces: [] };
    batches.set(what, batch);
    return batch;
  };

  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const lean = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const up = new THREE.Vector3();
  const color = new THREE.Color();
  const STEP = 0.02;

  const lay = ({ mesh, pieces }: Batch, ground: Ground, now: number) => {
    pieces.forEach((piece, i) => {
      const { what, x, z, seed } = piece;
      const { shades, size: [least, most] } = scatterOf(what);
      const random = createRandom(deriveSeed(seed, 1));
      const height = groundHeight(ground, x, z);
      up.set(groundHeight(ground, x - STEP, z) - groundHeight(ground, x + STEP, z), 2 * STEP, groundHeight(ground, x, z - STEP) - groundHeight(ground, x, z + STEP));
      // A piece lies loosely, not quite flat on the ground.
      up.normalize();
      up.x += (random() - 0.5) * 0.5;
      up.z += (random() - 0.5) * 0.5;
      lean.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, up.normalize());
      turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, random() * Math.PI * 2);
      size.setScalar(least + (most - least) * random() ** 1.5);
      const left = Math.min(Math.max(1 - (now - (born.get(piece) ?? -Infinity)) / FALL, 0), 1);
      place.set(x, height + FROM * left * (2 - left), z);
      mesh.setMatrixAt(i, matrix.compose(place, lean.multiply(turn), size));
      color.set(shades[Math.floor(random() * shades.length)]!).multiplyScalar(0.85 + random() * 0.3);
      mesh.setColorAt(i, color);
    });
    mesh.count = pieces.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return {
    group,
    /** Brings the pieces up to date, and returns whether some are still falling. */
    step(pieces: readonly Piece[], ground: Ground): boolean {
      const now = performance.now();
      if (shown?.pieces === pieces && shown.ground === ground && landed === 0) return false;
      if (shown?.pieces !== pieces) {
        const known = new Set(shown?.pieces);
        for (const { pieces: old } of batches.values()) old.length = 0;
        const counts = new Map<string, number>();
        for (const { what } of pieces) counts.set(what, (counts.get(what) ?? 0) + 1);
        for (const [what, count] of counts) batchFor(what, count);
        for (const piece of pieces) {
          // What was here when the page opened is already lying there.
          if (shown && !known.has(piece) && !born.has(piece)) {
            born.set(piece, now);
            landed = now + FALL;
          }
          batches.get(piece.what)!.pieces.push(piece);
        }
      }
      for (const batch of batches.values()) lay(batch, ground, now);
      shown = { pieces, ground };
      if (now >= landed) landed = 0;
      return true;
    },
  };
}

/** Each shape is about one unit across and lies on y = 0. Its colours are only light and dark, and each piece adds its own shade. */
function shapeOf(what: string): THREE.BufferGeometry {
  switch (scatterOf(what).name) {
    case "leaves":
      return leafShape();
    case "petals":
      return blade(0.5, 0.36, 0.22, 5);
    case "needles":
      return joined([-0.12, 0.05, 0.16].map((angle) => blade(0.5, 0.016, 0.03, 2).rotateY(angle)));
    case "twigs":
      return twig();
    case "bark":
      return chip();
    case "acorns":
      return acorn();
    case "shells":
      return shell();
    default:
      return stone();
  }
}

/** A dry leaf. */
export const leafShape = (): THREE.BufferGeometry => blade(0.5, 0.23, 0.16, 6);

function shaded(geometry: THREE.BufferGeometry, light: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) colors.fill(light(position.getX(i), position.getY(i), position.getZ(i)), i * 3, i * 3 + 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A leaf along x, folded a little along its middle and curled up at its ends. */
function blade(half: number, width: number, curl: number, steps: number): THREE.BufferGeometry {
  const points: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (t * 2 - 1) * half;
    const wide = width * Math.sin(Math.PI * t ** 0.8) + 0.002;
    const y = 0.03 + curl * (t * 2 - 1) ** 2;
    points.push(x, y + wide * 0.35, -wide, x, y, 0, x, y + wide * 0.35, wide);
    for (const shade of [1, 0.72, 1]) colors.push(shade, shade, shade);
    if (i === steps) break;
    const at = i * 3;
    for (const a of [at, at + 1]) index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function joined(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const loose = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  for (const name of ["position", "normal", "color"]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(loose.flatMap((part) => [...part.getAttribute(name)!.array]), 3));
  }
  return geometry;
}

function stone(): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const bump = 1 + 0.12 * Math.sin(x * 5 + 1) * Math.sin(z * 4 + y * 3);
    position.setXYZ(i, x * bump, y * 0.62 * bump + 0.35, z * 0.8 * bump);
  }
  // Rounded shading, although every triangle has points of its own.
  const normal = geometry.getAttribute("normal");
  const facing = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    facing.set(position.getX(i), (position.getY(i) - 0.35) * 2.2, position.getZ(i) * 1.4).normalize();
    normal.setXYZ(i, facing.x, facing.y, facing.z);
  }
  return shaded(geometry, (_, y) => 0.75 + 0.3 * y);
}

function twig(): THREE.BufferGeometry {
  const stick = (points: [number, number, number][], thick: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
    return shaded(new THREE.TubeGeometry(curve, 6, thick, 5), (_, y) => 0.8 + y * 3);
  };
  return joined([
    stick([[-0.5, 0.03, 0], [-0.15, 0.05, 0.05], [0.2, 0.03, -0.02], [0.5, 0.06, 0.05]], 0.028),
    stick([[0.05, 0.035, 0], [0.2, 0.06, 0.1], [0.3, 0.05, 0.22]], 0.018),
  ]);
}

function chip(): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(1, 0.16, 0.6, 3, 1, 2);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    position.setXYZ(i, x + 0.1 * Math.sin(z * 9), y + 0.1 + 0.18 * x * x, z * (1 - 0.35 * Math.abs(x)) + 0.06 * Math.sin(x * 8));
  }
  geometry.computeVertexNormals();
  return shaded(geometry, (_, y) => (y > 0.15 ? 1 : 0.7));
}

function acorn(): THREE.BufferGeometry {
  const spin = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 10);
  const nut = shaded(spin([[0, -0.95], [0.08, -0.85], [0.42, -0.55], [0.55, -0.1], [0.5, 0.15]]), () => 1.1);
  const cap = shaded(spin([[0.62, 0.05], [0.66, 0.2], [0.5, 0.45], [0.12, 0.58], [0.07, 0.8], [0, 0.8]]), () => 0.55);
  return joined([nut, cap]).rotateZ(1.35).translate(0, 0.55, 0);
}

function shell(): THREE.BufferGeometry {
  const points: number[] = [];
  const index: number[] = [];
  const [ribs, steps] = [14, 4];
  for (let i = 0; i <= ribs; i++) {
    const angle = (i / ribs - 0.5) * 2.5;
    const rib = i % 2 ? 0.05 : 0;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      points.push(Math.cos(angle) * t - 0.45, 0.04 + Math.sin(t * Math.PI * 0.8 + 0.15) * 0.34 + rib * t, Math.sin(angle) * t * 0.9);
      if (i === ribs || j === steps) continue;
      const at = i * (steps + 1) + j;
      index.push(at, at + 1, at + steps + 1, at + 1, at + steps + 2, at + steps + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return shaded(geometry, (x, _, z) => 0.82 + 0.25 * Math.cos(Math.hypot(x + 0.45, z) * 22));
}
