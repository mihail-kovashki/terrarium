import { createRandom, deriveSeed, type Random } from "./random";
import { JAR } from "./jar";
import { createSoil, shapeSoil, type Soil } from "./soil";
import type { Vessel } from "./vessel";

/**
 * One part of the shape of a new jar's ground. Places are as the player first
 * sees them: x to the right, z towards the player, and the jar's inside reaches
 * a little past 1 in every direction. Angles are in degrees, anticlockwise from
 * the right as seen from above. Heights are in jar units, where the level bed is
 * 0.22 above the lowest and 0.53 below the highest that soil can be.
 */
export type Feature =
  | { kind: "level"; height: number }
  /** A round rise, or a hollow when the height is negative. */
  | { kind: "mound"; x: number; z: number; height: number; width: number }
  /** A long rise or, when negative, a channel along a line through x, z. */
  | { kind: "ridge"; x: number; z: number; angle: number; height: number; width: number; winding?: number }
  /** The ground climbs towards this direction. */
  | { kind: "slope"; towards: number; height: number }
  /** Rows of dunes, steeper on the side they move towards. */
  | { kind: "dunes"; towards: number; height: number; length: number }
  /** Flat steps, one above the other, climbing towards this direction. */
  | { kind: "terraces"; towards: number; steps: number; height: number }
  /** A rise all around the edge, with the middle left low. */
  | { kind: "bowl"; height: number; width: number }
  /** A steep mountain with a rounded top. */
  | { kind: "peak"; x: number; z: number; height: number; width: number }
  /** Round pits in rows, or round hills when the height is positive. One is in the middle if `centred`, and anywhere otherwise. */
  | { kind: "pits"; height: number; width: number; apart: number; centred?: boolean }
  /** Straight rows, as in a field. */
  | { kind: "furrows"; towards: number; height: number; apart: number }
  /** A flat top with sloping sides. */
  | { kind: "table"; x: number; z: number; height: number; width: number }
  /** Unevenness of about this size across. */
  | { kind: "rough"; height: number; size: number };

/** How the places above lie in a vessel: turned to its front, and drawn out to fill it. */
function layOf({ front, half }: Vessel) {
  return { cos: Math.cos(front), sin: Math.sin(front), wide: half.x / JAR.half.x, deep: half.z / JAR.half.z };
}

/** Where in a vessel a place in a landscape is. */
export function placeIn(vessel: Vessel, x: number, z: number): { x: number; z: number } {
  const { cos, sin, wide, deep } = layOf(vessel);
  return { x: (x * cos + z * sin) * wide, z: (z * cos - x * sin) * deep };
}

const TURN = Math.PI / 180;
const smooth = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
};

/** The ground of a new jar. Each seed shifts the features a little, so that no two jars start alike. */
export function layTerrain(seed: number, features: readonly Feature[], vessel: Vessel = JAR): Soil {
  const random = createRandom(deriveSeed(seed, 2));
  const parts = features.map((feature) => rise(feature, random));
  const { cos, sin, wide, deep } = layOf(vessel);
  return shapeSoil(createSoil(seed, vessel), (x, z, height) => {
    const [ox, oz] = [x / wide, z / deep];
    const [px, pz] = [ox * cos - oz * sin, oz * cos + ox * sin];
    return parts.reduce((sum, part) => part(px, pz, sum), height);
  });
}

function rise(feature: Feature, random: Random): (x: number, z: number, height: number) => number {
  const about = (value: number, by: number) => value + (random() * 2 - 1) * by;
  switch (feature.kind) {
    case "level":
      return (_x, _z, height) => height + feature.height;
    case "mound": {
      const [cx, cz] = [about(feature.x, 0.07), about(feature.z, 0.07)];
      const top = feature.height * about(1, 0.12);
      return (x, z, height) => height + top * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / feature.width ** 2);
    }
    case "ridge": {
      const angle = about(feature.angle, 6) * TURN;
      const [dx, dz] = [Math.cos(angle), -Math.sin(angle)];
      const phase = random() * Math.PI * 2;
      return (x, z, height) => {
        const [ox, oz] = [x - feature.x, z - feature.z];
        const along = ox * dx + oz * dz;
        const across = ox * -dz + oz * dx + (feature.winding ?? 0) * Math.sin(along * 3.2 + phase);
        return height + feature.height * Math.exp(-((across / feature.width) ** 2));
      };
    }
    case "slope": {
      const angle = about(feature.towards, 8) * TURN;
      return (x, z, height) =>
        height + feature.height * (smooth((x * Math.cos(angle) - z * Math.sin(angle)) / 2.2 + 0.5) - 0.5);
    }
    case "dunes": {
      const angle = about(feature.towards, 10) * TURN;
      const phase = random();
      const bend = random() * Math.PI * 2;
      return (x, z, height) => {
        const along = x * Math.cos(angle) - z * Math.sin(angle);
        const across = x * Math.sin(angle) + z * Math.cos(angle);
        const t = (((along + 0.12 * Math.sin(across * 2.6 + bend)) / feature.length + phase) % 1 + 1) % 1;
        // A long climb and a short fall.
        const crest = t < 0.68 ? smooth(t / 0.68) : 1 - smooth((t - 0.68) / 0.32);
        return height + feature.height * (crest - 0.4) * (0.75 + 0.25 * Math.sin(across * 1.7 + bend * 2));
      };
    }
    case "terraces": {
      const angle = about(feature.towards, 6) * TURN;
      const bend = random() * Math.PI * 2;
      return (x, z, height) => {
        const along = (x * Math.cos(angle) - z * Math.sin(angle) + 0.1 * Math.sin(x * 2.4 + z * 1.9 + bend)) / 2.1 + 0.5;
        const step = Math.min(Math.max(along, 0), 0.999) * feature.steps;
        return height + feature.height * ((Math.floor(step) + smooth((step % 1) / 0.3)) / feature.steps - 0.5);
      };
    }
    case "bowl":
      return (x, z, height) => height + feature.height * smooth((Math.hypot(x, z) - 1.1 + feature.width) / feature.width);
    case "peak": {
      const [cx, cz] = [about(feature.x, 0.05), about(feature.z, 0.05)];
      const spur = random() * Math.PI * 2;
      return (x, z, height) => {
        const [ox, oz] = [x - cx, z - cz];
        const away = Math.hypot(ox, oz) / (feature.width * (1 + 0.14 * Math.sin(Math.atan2(oz, ox) * 3 + spur)));
        // Rounded where it would be sharp, and running out softly at its foot.
        return height + feature.height * Math.max(1.06 - Math.hypot(away, 0.12) ** 0.85, 0) ** 1.25;
      };
    }
    case "pits": {
      const [ox, oz] = feature.centred ? [0, 0] : [random() * feature.apart, random() * feature.apart];
      return (x, z, height) => {
        // Every other row is shifted by half a step.
        const row = Math.round((z + oz) / (feature.apart * 0.87));
        const shift = row % 2 === 0 ? 0 : feature.apart / 2;
        const across = x + ox - shift - Math.round((x + ox - shift) / feature.apart) * feature.apart;
        const away = Math.hypot(across, z + oz - row * feature.apart * 0.87);
        return height + feature.height * (1 - smooth((away - feature.width * 0.35) / (feature.width * 0.65)));
      };
    }
    case "furrows": {
      const angle = about(feature.towards, 3) * TURN;
      const phase = random() * Math.PI * 2;
      return (x, z, height) =>
        height + (feature.height / 2) * Math.sin(((x * Math.cos(angle) - z * Math.sin(angle)) / feature.apart) * Math.PI * 2 + phase);
    }
    case "table": {
      const [cx, cz] = [about(feature.x, 0.05), about(feature.z, 0.05)];
      return (x, z, height) => {
        const away = Math.hypot(x - cx, z - cz) / feature.width;
        return height + feature.height * (1 - smooth((away - 0.72) / 0.5));
      };
    }
    case "rough": {
      const waves = Array.from({ length: 6 }, () => {
        const angle = random() * Math.PI * 2;
        const often = (Math.PI * 2 * (0.7 + random() * 0.8)) / feature.size;
        return { x: Math.cos(angle) * often, z: Math.sin(angle) * often, phase: random() * 7 };
      });
      return (x, z, height) =>
        height +
        waves.reduce((sum, wave) => sum + Math.sin(wave.x * x + wave.z * z + wave.phase), 0) * (feature.height / 3);
    }
  }
}
