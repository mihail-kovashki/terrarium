import * as THREE from "three";

/** What a draughtsman would look at before drawing a line: which part each point belongs to, how far away it is and which way it faces. Rows run from the top down. */
export interface Measured {
  width: number;
  height: number;
  /** A number for each part, such as a leaf or a stalk, and 0 for nothing. Parts of one thing have numbers next to each other. */
  part: Uint32Array;
  /** Which thing each part belongs to: 1 for the ground, and from 2 on for what stands on it. */
  thing: Uint16Array;
  /** Away from the eye, in units. */
  depth: Float32Array;
  /** Towards the right, up and towards the eye. */
  facing: Float32Array;
}

const GROUND = 1;

const vertexShader = /* glsl */ `
  attribute vec3 part;
  varying vec3 vPart;
  varying vec3 vFacing;
  varying float vAway;
  void main() {
    vPart = part;
    vFacing = normalMatrix * normal;
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    vAway = -seen.z;
    gl_Position = projectionMatrix * seen;
  }
`;
const materials = {
  part: new THREE.ShaderMaterial({ vertexShader, fragmentShader: "varying vec3 vPart;\nvoid main() { gl_FragColor = vec4(vPart, 1.0); }", side: THREE.DoubleSide, toneMapped: false }),
  facing: new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: "varying vec3 vFacing;\nvarying float vAway;\nvoid main() { gl_FragColor = vec4(normalize(vFacing) * (gl_FrontFacing ? 1.0 : -1.0), vAway); }",
    side: THREE.DoubleSide,
    toneMapped: false,
  }),
};

/** Numbers the pieces of a mesh that hang together, from `first` on. Leaves are pieces of their own, because they share no corner with their stalk. */
function numberParts({ index, attributes }: THREE.BufferGeometry, first: number): { part: Uint8Array; next: number } {
  const { count } = attributes.position!;
  const root = Uint32Array.from({ length: count }, (_, i) => i);
  const find = (i: number) => {
    while (root[i] !== i) i = root[i] = root[root[i]!]!;
    return i;
  };
  const corners = index?.array ?? root.slice();
  for (let i = 0; i < corners.length; i += 3) {
    const a = find(corners[i]!);
    root[find(corners[i + 1]!)] = a;
    root[find(corners[i + 2]!)] = a;
  }
  const numbers = new Map<number, number>();
  const part = new Uint8Array(count * 3);
  let next = first;
  for (let i = 0; i < count; i++) {
    const own = find(i);
    let number = numbers.get(own);
    if (number === undefined) numbers.set(own, (number = next++));
    part.set([number >> 16, (number >> 8) & 255, number & 255], i * 3);
  }
  return { part, next };
}

/** Measures things from where the camera stands. `ground` may be left out, and then they float. */
export function measure(renderer: THREE.WebGLRenderer, camera: THREE.Camera, things: readonly THREE.Mesh[], ground: THREE.Mesh | undefined, width: number, height: number): Measured {
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  /** Where the numbers of each thing begin. */
  const starts: number[] = [];
  let next = 1;
  const stands: THREE.Mesh[] = [];
  const add = (mesh: THREE.Mesh) => {
    const { index, attributes } = mesh.geometry;
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute("position", attributes.position!);
    geometry.setAttribute("normal", attributes.normal!);
    starts.push(next);
    const numbered = numberParts(mesh.geometry, next);
    next = numbered.next;
    geometry.setAttribute("part", new THREE.BufferAttribute(numbered.part, 3, true));
    const stand = new THREE.Mesh(geometry);
    stand.matrixAutoUpdate = false;
    stand.matrixWorld.copy(mesh.matrixWorld);
    stand.frustumCulled = false;
    stands.push(stand);
    scene.add(stand);
  };
  if (ground) add(ground);
  else starts.push(next);
  for (const thing of things) add(thing);

  const before = { color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha(), target: renderer.getRenderTarget() };
  renderer.setClearColor(0, 0);
  const read = <T extends Uint8Array | Float32Array>(material: THREE.Material, type: THREE.TextureDataType, into: T): T => {
    const target = new THREE.WebGLRenderTarget(width, height, { type, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    scene.overrideMaterial = material;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, into);
    target.dispose();
    return into;
  };
  const parts = read(materials.part, THREE.UnsignedByteType, new Uint8Array(width * height * 4));
  const faces = read(materials.facing, THREE.FloatType, new Float32Array(width * height * 4));
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  for (const { geometry } of stands) {
    // The rest belongs to the jar.
    for (const name of ["position", "normal"]) geometry.deleteAttribute(name);
    geometry.setIndex(null);
    geometry.dispose();
  }

  const all = width * height;
  const measured: Measured = { width, height, part: new Uint32Array(all), thing: new Uint16Array(all), depth: new Float32Array(all).fill(Infinity), facing: new Float32Array(all * 3) };
  const thingOf = (part: number) => {
    let [low, high] = [0, starts.length - 1];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle]! <= part) low = middle;
      else high = middle - 1;
    }
    return low + GROUND;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((height - 1 - y) * width + x) * 4;
      if (parts[from + 3] === 0) continue;
      const to = y * width + x;
      const part = (parts[from]! << 16) | (parts[from + 1]! << 8) | parts[from + 2]!;
      measured.part[to] = part;
      measured.thing[to] = to > 0 && measured.part[to - 1] === part ? measured.thing[to - 1]! : thingOf(part);
      measured.depth[to] = faces[from + 3]!;
      measured.facing.set(faces.subarray(from, from + 3), to * 3);
    }
  }
  return measured;
}
