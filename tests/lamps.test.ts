import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { landscapeOf } from "../src/landscape";
import { atHour } from "../src/render/daylight";
import { createLamps } from "../src/render/lamps";
import type { JarState } from "../src/sim/state";

/** How brightly a lantern lights up what stands around it, in this landscape at this hour. */
function lightAt(name: string, hour: number): number {
  const lamps = createLamps();
  const items = new THREE.Group();
  const lantern = new THREE.Mesh();
  lantern.userData.id = 1;
  items.add(lantern);
  const { look, night } = atHour(landscapeOf(name), hour);
  lamps.dress(look, night);
  lamps.follow(items, { items: [{ id: 1, model: "ornament-lantern-tall", kind: "ornament", scale: 1 }] } as unknown as JarState);
  return Math.max(...lamps.group.children.filter((one) => one instanceof THREE.PointLight).map((one) => one.intensity));
}

describe("lamps", () => {
  it("shine as brightly at night on a sunny hill as in a wood", () => {
    expect(lightAt("millers-hill", 23)).toBeCloseTo(0.6, 2);
    expect(lightAt("forest", 23)).toBeCloseTo(0.6, 2);
  });

  it("are out on a sunny hill by day", () => {
    expect(lightAt("millers-hill", 12)).toBe(0);
  });
});

describe("a lamp that is out", () => {
  // three.js may word this part of its shader differently one day, and the lamps would then cost time again without anybody noticing.
  it("is passed over at every point it could light", () => {
    const [, lights] = /NUM_POINT_LIGHTS; i \+\+ \) \{([\s\S]*?)#pragma unroll_loop_end/.exec(THREE.ShaderChunk.lights_fragment_begin)!;
    expect(lights).toContain("if ( pointLight.color != vec3( 0.0 ) )");
    expect(lights).toContain("if ( directLight.visible ) { RE_Direct(");
  });
});
