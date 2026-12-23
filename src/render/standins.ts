import * as THREE from "three";
import { JAR } from "../sim/jar";

/** Thirty simple shapes on a bed of soil, standing in for a full jar in the glass test. */
export function createStandIns(): THREE.Object3D {
  const group = new THREE.Group();
  let seed = 11;
  const chance = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const soil = new THREE.Mesh(
    new THREE.LatheGeometry(soilOutline(), 64),
    new THREE.MeshStandardMaterial({ color: "#5b4433", roughness: 1 }),
  );
  soil.name = "soil";
  soil.receiveShadow = true;
  group.add(soil);

  const shapes = [
    new THREE.ConeGeometry(0.13, 0.75, 24),
    new THREE.IcosahedronGeometry(0.17, 3),
    new THREE.TorusKnotGeometry(0.11, 0.035, 96, 12),
  ];
  const colours = ["#6f8f4e", "#8fa86a", "#4f7350", "#8d8a80", "#8a6a4b"];
  for (let i = 0; i < 30; i++) {
    const mesh = new THREE.Mesh(
      shapes[i % shapes.length],
      new THREE.MeshStandardMaterial({
        color: colours[i % colours.length],
        roughness: 0.85,
      }),
    );
    const angle = chance() * Math.PI * 2;
    const radius = Math.sqrt(chance()) * 0.88;
    const scale = 0.7 + chance() * 0.9;
    mesh.position.set(
      Math.cos(angle) * radius,
      0.56 + (i % 3 === 0 ? 0.36 : 0.12) * scale,
      Math.sin(angle) * radius,
    );
    mesh.rotation.y = chance() * 6;
    mesh.scale.setScalar(scale);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function soilOutline(): THREE.Vector2[] {
  const top = 0.56;
  const side = JAR.inner
    .filter(([, y]) => y < top)
    .map(([r, y]) => new THREE.Vector2(r * 0.995, y));
  return [...side, new THREE.Vector2(JAR.innerRadius * 0.995, top), new THREE.Vector2(0, top)];
}
