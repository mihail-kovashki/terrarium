import * as THREE from "three";

/** What a snip takes, as it is drawn just now. */
export interface Aim {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  /** For each corner, whether it falls. */
  falls: Uint8Array;
  /** Where the blades close, and which way what falls goes from there. In the scene. */
  at: THREE.Vector3;
  forward: THREE.Vector3;
  /** Half as thick as the stem there. */
  radius: number;
}

/** How fast things fall, in units of the jar. Real ones would be down before anybody saw it. */
const GRAVITY = 3.6;
/** How long a piece lies there, and how long it takes to go. In seconds. */
const LIES = 1.6;
const GOES = 0.7;
/** No more than this many lie around. */
const MOST = 14;
const SLOWEST = 0.35;

/** The triangles of a plant with a corner that falls. */
function fallen({ mesh, falls }: Aim): number[] {
  const { array } = mesh.geometry.index!;
  const found: number[] = [];
  for (let i = 0; i < array.length; i += 3) {
    const [a, b, c] = [array[i]!, array[i + 1]!, array[i + 2]!];
    if (falls[a] && falls[b] && falls[c]) found.push(a, b, c);
  }
  return found;
}

/** Lights up what would fall, and lets it fall. */
export function createSnippedView() {
  const group = new THREE.Group();
  const shine = new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const lit = new THREE.Mesh(new THREE.BufferGeometry(), shine);
  lit.matrixAutoUpdate = false;
  lit.frustumCulled = false;
  lit.visible = false;
  group.add(lit);
  const pieces: { mesh: THREE.Mesh; from: number; floor: number; speed: number; turn: THREE.Vector3; fell: number; lies: number; size: number }[] = [];

  const remove = (at: number) => {
    const [piece] = pieces.splice(at, 1);
    if (!piece) return;
    group.remove(piece.mesh);
    piece.mesh.geometry.dispose();
  };

  return {
    group,
    /** Lights up what would fall, or nothing. */
    light(aim: Aim | undefined): void {
      lit.visible = aim !== undefined;
      if (!aim) return;
      // It shares the corners with the plant itself, so it moves with it.
      const shown = lit.geometry;
      shown.setAttribute("position", aim.mesh.geometry.getAttribute("position"));
      shown.setIndex(fallen(aim));
      aim.mesh.updateWorldMatrix(true, false);
      lit.matrix.copy(aim.mesh.matrixWorld);
      lit.matrixWorldNeedsUpdate = true;
    },
    /** Lets a piece fall as it is drawn now, down to `floor`. Call it before the plant is drawn without it. */
    drop(aim: Aim, floor: (x: number, z: number) => number): void {
      const { mesh } = aim;
      const triangles = fallen(aim);
      if (triangles.length === 0) return;
      const names = new Map<number, number>();
      const index = triangles.map((corner) => {
        const known = names.get(corner);
        if (known !== undefined) return known;
        names.set(corner, names.size);
        return names.size - 1;
      });
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(mesh.geometry.attributes)) {
        const { array, itemSize, normalized } = attribute as THREE.BufferAttribute;
        const some = new (array.constructor as new (length: number) => THREE.TypedArray)(names.size * itemSize);
        for (const [was, is] of names) for (let i = 0; i < itemSize; i++) some[is * itemSize + i] = array[was * itemSize + i]!;
        geometry.setAttribute(name, new THREE.BufferAttribute(some, itemSize, normalized));
      }
      geometry.setIndex(index);
      mesh.updateWorldMatrix(true, false);
      geometry.applyMatrix4(mesh.matrixWorld);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox!;
      const middle = box.getCenter(new THREE.Vector3());
      geometry.translate(-middle.x, -middle.y, -middle.z);
      geometry.computeBoundingSphere();
      const piece = new THREE.Mesh(geometry, mesh.material);
      if (mesh.customDepthMaterial) piece.customDepthMaterial = mesh.customDepthMaterial;
      piece.castShadow = piece.receiveShadow = true;
      piece.position.copy(middle);
      const high = box.max.y - box.min.y;
      // It comes to lie flat, more or less.
      const lying = Math.min(floor(middle.x, middle.z) + Math.min(high * 0.25, 0.05), middle.y);
      const tips = new THREE.Vector3(aim.forward.z, 0, -aim.forward.x);
      if (tips.lengthSq() < 1e-4) tips.set(1, 0, 0);
      group.add(piece);
      pieces.push({ mesh: piece, from: middle.y, floor: lying, speed: 0, turn: tips.normalize(), fell: 0, lies: 0, size: 1 });
      while (pieces.length > MOST) remove(0);
    },
    /** Returns whether anything moves. */
    step(seconds: number): boolean {
      for (let i = pieces.length - 1; i >= 0; i--) {
        const piece = pieces[i]!;
        const { mesh, floor, from, turn } = piece;
        if (mesh.position.y > floor) {
          // Leaves are held up by the air.
          piece.speed = Math.min(piece.speed + GRAVITY * seconds, 1.5);
          mesh.position.y = Math.max(mesh.position.y - Math.max(piece.speed, SLOWEST * seconds) * seconds, floor);
          const way = from - floor < 1e-3 ? 1 : (from - mesh.position.y) / (from - floor);
          mesh.quaternion.setFromAxisAngle(turn, way * Math.min(1.2, (from - floor) * 3));
          continue;
        }
        piece.lies += seconds;
        if (piece.lies < LIES) continue;
        const left = 1 - (piece.lies - LIES) / GOES;
        if (left <= 0) remove(i);
        else mesh.scale.setScalar(left * left * (3 - 2 * left));
      }
      return pieces.length > 0;
    },
  };
}
