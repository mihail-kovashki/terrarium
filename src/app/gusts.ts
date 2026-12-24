/**
 * Moving air, worked out sample by sample. Steady noise that swells evenly
 * sounds like a fan, and like static when it is quiet. So each gust is a sound
 * of its own with an end, made of a few uneven pushes, and leaves are thousands
 * of small knocks that come thicker the harder it blows. Between two gusts there
 * is nothing at all.
 */

/** Left and right, at `RATE`. */
export type Sides = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
/** Enough for the hiss of leaves, and half the work of the usual rate. */
export const RATE = 24000;
/** Samples for each step of the slow curves. */
const STEP = 120;

type Chance = () => number;
const within = (chance: Chance, low: number, high: number) => low + chance() * (high - low);

/** How hard it blows over time, from 0 to 1: a few pushes that overlap, each with a quick rise and a longer fall. */
function pushes(seconds: number, count: number, chance: Chance): Float32Array {
  const curve = new Float32Array(Math.ceil((seconds * RATE) / STEP) + 1);
  for (let i = 0; i < count; i++) {
    const start = i === 0 ? 0 : within(chance, 0, 0.55) * seconds;
    const rise = within(chance, 0.06, 0.2) * seconds;
    const fall = within(chance, 0.12, 0.3) * seconds;
    const strength = within(chance, 0.35, 1);
    for (let k = 0; k < curve.length; k++) {
      const t = (k * STEP) / RATE - start;
      if (t <= 0) continue;
      const up = Math.min(t / rise, 1);
      curve[k]! += strength * up * up * (3 - 2 * up) * Math.exp(-Math.max(t - rise, 0) / fall);
    }
  }
  // Air tumbles: slow and quick changes on top of each other, stronger upwards than downwards.
  let [slow, quick, most] = [0, 0, 0];
  for (let k = 0; k < curve.length; k++) {
    slow += (within(chance, -1, 1) - slow) * 0.035;
    quick += (within(chance, -1, 1) - quick) * 0.16;
    const left = (curve.length - 1 - k) / curve.length;
    curve[k]! *= Math.exp(slow * 3.2 + quick * 0.8) * Math.min(left * 6, 1);
    most = Math.max(most, curve[k]!);
  }
  return curve.map((value) => value / most);
}

/** The curve at a sample, a moment later on one side than on the other, because a gust comes from somewhere. */
function at(curve: Float32Array, sample: number): number {
  if (sample <= 0) return 0;
  const k = sample / STEP;
  const i = Math.floor(k);
  const [a, b] = [curve[i] ?? 0, curve[i + 1] ?? 0];
  return a + (b - a) * (k - i);
}

const emptySides = (seconds: number): Sides => {
  const length = Math.ceil(seconds * RATE);
  return [new Float32Array(length), new Float32Array(length)];
};

/** As loud as the others, however it came out: the loudest tenth of a second is at 0.25 on average. */
function level(sides: Sides): Sides {
  const part = RATE / 10;
  let most = 0;
  for (let from = 0; from + part <= sides[0].length; from += part) {
    let sum = 0;
    for (const side of sides) for (let i = from; i < from + part; i++) sum += side[i]! * side[i]!;
    most = Math.max(most, sum / part / 2);
  }
  const by = most > 0 ? 0.25 / Math.sqrt(most) : 0;
  for (const side of sides) for (let i = 0; i < side.length; i++) side[i]! *= by;
  return sides;
}

/** Air over open ground. It gets brighter as it gets stronger, and has no pitch of its own. */
export function airGust(chance: Chance): Sides {
  const seconds = within(chance, 5, 11);
  const curve = pushes(seconds, Math.floor(within(chance, 2, 5)), chance);
  const sides = emptySides(seconds);
  const late = within(chance, -0.5, 0.5) * RATE;
  sides.forEach((side, which) => {
    const later = Math.max(which === 0 ? late : -late, 0);
    let [first, second, rumble, share] = [0, 0, 0, 0];
    for (let i = 0; i < side.length; i++) {
      const force = at(curve, i - later);
      if (i % 16 === 0) share = 1 - Math.exp((-2 * Math.PI * (180 + 700 * force)) / RATE);
      first += (chance() * 2 - 1 - first) * share;
      second += (first - second) * share;
      // The lowest part only makes small speakers rattle.
      rumble += (second - rumble) * 0.018;
      side[i] = (second - rumble + (first - second) * 0.25) * force ** 1.15;
    }
  });
  return level(sides);
}

/** Where leaves ring, in hertz: large soft ones low and thin dry ones high. */
const RINGS = [1500, 2700, 4300, 6900];

/** A crown or tall grass in a gust. Weakly blown, one hears single leaves. */
export function leafGust(chance: Chance, seconds = within(chance, 4, 9), most = 1): Sides {
  const curve = pushes(seconds, Math.max(1, Math.round(seconds / 2.2)), chance);
  const sides = emptySides(seconds);
  const late = within(chance, -0.4, 0.4) * RATE;
  sides.forEach((side, which) => {
    const later = Math.max(which === 0 ? late : -late, 0);
    const rings = RINGS.map((pitch) => {
      const fade = Math.exp((-Math.PI * pitch * 0.55) / RATE);
      return { a: 2 * fade * Math.cos((2 * Math.PI * pitch) / RATE), b: -fade * fade, one: 0, two: 0 };
    });
    for (let i = 0; i < side.length; i++) {
      const force = at(curve, i - later) * most;
      let sum = 0;
      // Up to about two thousand knocks a second, few of them loud.
      const knocks = force > 0 && chance() < 0.085 * force ** 1.6;
      const struck = knocks ? Math.floor(chance() * RINGS.length * (0.6 + 0.4 * force)) : -1;
      for (let r = 0; r < rings.length; r++) {
        const ring = rings[r]!;
        const hit = r === struck ? (chance() < 0.5 ? -1 : 1) * (0.12 + chance() ** 5) : 0;
        const now = hit + ring.a * ring.one + ring.b * ring.two;
        ring.two = ring.one;
        ring.one = now;
        sum += now;
      }
      side[i] = sum * (0.35 + 0.65 * force);
    }
  });
  return level(sides);
}

/** A few leaves that move for a moment while the rest are still. */
export const leafStir = (chance: Chance): Sides => leafGust(chance, within(chance, 0.6, 1.8), 0.22);

/** A wave: it gathers, breaks, and runs back over the beach while the foam dies away. */
export function wave(chance: Chance): Sides {
  const [gather, wash] = [within(chance, 1.8, 3.6), within(chance, 3, 6)];
  const seconds = gather + wash;
  const sides = emptySides(seconds);
  const uneven = pushes(seconds, 3, chance);
  const along = within(chance, -0.45, 0.45) * RATE;
  sides.forEach((side, which) => {
    // It breaks along the beach, first at one end.
    const later = Math.max(which === 0 ? along : -along, 0);
    let [low, body, dull, last] = [0, 0, 0, 0];
    for (let i = 0; i < side.length; i++) {
      const t = (i - later) / RATE - gather;
      const white = chance() * 2 - 1;
      const swell = t < 0 ? Math.max(1 + t / gather, 0) ** 3 : Math.exp(-t / (wash * 0.16));
      const foam = t < -0.25 ? 0 : t < 0.15 ? (t + 0.25) / 0.4 : Math.exp(-(t - 0.15) / (wash * 0.24));
      low += (white - low) * 0.06;
      body += (low - body) * 0.09;
      // Bubbles burst one by one, fewer and fewer.
      const burst = chance() < 0.02 + 0.5 * foam ? white * (0.3 + chance() ** 3) : 0;
      dull += (burst - dull) * (0.25 + 0.35 * foam);
      const hiss = dull - last;
      last = dull;
      const end = Math.min((side.length - i) / (RATE * 0.8), 1);
      side[i] = (body * 3 * swell + hiss * foam * (1.1 + 1.2 * at(uneven, i))) * end;
    }
  });
  return level(sides);
}
