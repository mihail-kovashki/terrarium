import * as THREE from "three";
import { innerRadiusAt, fromCore } from "../sim/vessel";
import { createRandom, deriveSeed } from "../sim/random";
import { soilHeight, type Soil } from "../sim/soil";
import { createGlow } from "./glow";

const MOST = 420;
/** It glows where the water is this shallow, and most right at its edge. */
const SHALLOW = 0.075;
/** From here on the vessel is an aquarium, and it drifts between the corals instead. */
const DEEP = 0.7;
/** How far above the ground it drifts there. */
const DRIFTS = 0.55;
/** Deep blue around a pale heart. */
const LOOK = { halo: [0.05, 0.42, 1], heart: [0.75, 1, 1], size: 0.13 } as const;
export const PLANKTON = "#2f8dff";

export interface Plankton {
  points: THREE.Points;
  /** Finds its places anew, after the ground or the water has changed. */
  settle(soil: Soil, water: number | undefined, seed: number): void;
  /** How brightly it glows, from 0 to 1, and where its slow waves are, in seconds. */
  glow(strength: number, time: number): void;
  /** A few places spread over it, for the light that it throws. */
  middles(): THREE.Vector3[];
}

/**
 * The blue glow of a warm sea at night: tiny things that light up where the
 * water moves, along the beach and between corals. Like fireflies, it lights
 * nothing around it.
 */
export function createPlankton(): Plankton {
  const { points, positions, glows } = createGlow(MOST, LOOK);
  const own = Array.from({ length: MOST }, () => ({ angle: 0, bright: 0, phase: 0 }));
  let count = 0;
  points.visible = false;
  return {
    points,
    settle(soil, water, seed) {
      const { vessel } = soil;
      const random = createRandom(deriveSeed(seed, 0x5ea));
      count = 0;
      for (let i = 0; water !== undefined && i < 9000 && count < MOST; i++) {
        const x = (random() * 2 - 1) * vessel.half.x;
        const z = (random() * 2 - 1) * vessel.half.z;
        const ground = soilHeight(soil, x, z);
        const depth = water - ground;
        const isDeep = depth > DEEP;
        if (depth <= 0.003 || (!isDeep && depth > SHALLOW)) continue;
        const y = isDeep ? ground + 0.05 + random() ** 1.6 * Math.min(DRIFTS, depth - 0.1) : water + 0.004;
        if (fromCore(vessel, x, z) > innerRadiusAt(vessel, y) - 0.03) continue;
        // In deep water there is only a little, everywhere.
        if (random() > (isDeep ? 0.05 : (1 - depth / SHALLOW) ** 1.5)) continue;
        positions.setXYZ(count, x, y, z);
        own[count++] = { angle: Math.atan2(x, z), bright: 0.5 + 0.9 * random() ** 2, phase: random() * Math.PI * 2 };
      }
      positions.needsUpdate = true;
    },
    glow(strength, time) {
      points.visible = strength > 0 && count > 0;
      if (!points.visible) return;
      for (let i = 0; i < MOST; i++) {
        const { angle, bright, phase } = own[i]!;
        // It lights up as a wave comes by, and each has a little time of its own.
        const wave = 0.5 + 0.5 * Math.sin(angle * 3 - time * 0.45 + phase * 0.35);
        glows.setX(i, i < count ? strength * bright * (0.3 + 0.7 * wave * wave) : 0);
      }
      glows.needsUpdate = true;
    },
    middles() {
      const few = Math.min(count, 1) * 3;
      return Array.from({ length: few }, (_, part) => {
        const middle = new THREE.Vector3();
        let many = 0;
        for (let i = 0; i < count; i++) {
          if (Math.floor(((own[i]!.angle + Math.PI) / (2 * Math.PI)) * few) % few !== part) continue;
          middle.x += positions.getX(i);
          middle.y += positions.getY(i);
          middle.z += positions.getZ(i);
          many++;
        }
        return many > 0 ? middle.divideScalar(many) : undefined;
      }).filter((middle) => middle !== undefined);
    },
  };
}
