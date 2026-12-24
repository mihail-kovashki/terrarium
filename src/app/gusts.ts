/**
 * Moving air over open land, worked out sample by sample. Steady noise that
 * swells evenly sounds like a fan, and like static when it is quiet, while
 * gusts with nothing between them sound choppy. So each gust is long and made of
 * a few uneven pushes, and a breeze that never stays the same lies under them.
 */

/** Left and right, at `RATE`. */
export type Sides = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>];
/** Enough for air, and half the work of the usual rate. */
export const RATE = 24000;
/** Samples for each step of the slow curves. */
const STEP = 120;

type Chance = () => number;
const within = (chance: Chance, low: number, high: number) => low + chance() * (high - low);

/** How hard it blows over time, from 0 to 1: a few pushes that run into each other, each with a quicker rise and a longer fall. */
function pushes(seconds: number, count: number, chance: Chance): Float32Array {
  const curve = new Float32Array(Math.ceil((seconds * RATE) / STEP) + 1);
  for (let i = 0; i < count; i++) {
    const start = i === 0 ? 0 : within(chance, 0, 0.55) * seconds;
    const rise = within(chance, 0.16, 0.32) * seconds;
    const fall = within(chance, 0.22, 0.42) * seconds;
    const strength = within(chance, 0.35, 1);
    for (let k = 0; k < curve.length; k++) {
      const t = (k * STEP) / RATE - start;
      if (t <= 0) continue;
      const up = Math.min(t / rise, 1);
      curve[k]! += strength * up * up * (3 - 2 * up) * Math.exp(-Math.max(t - rise, 0) / fall);
    }
  }
  const tumbles = tumbling(chance, 1.7);
  let most = 0;
  for (let k = 0; k < curve.length; k++) {
    const left = (curve.length - 1 - k) / curve.length;
    curve[k]! *= tumbles() * Math.min(left * 4, 1);
    most = Math.max(most, curve[k]!);
  }
  return curve.map((value) => value / most);
}

/** Air never moves evenly. Gives how much stronger it is at each step than on average: slow and quick changes on top of each other. */
function tumbling(chance: Chance, slow: number): () => number {
  let [slowly, quickly] = [0, 0];
  return () => {
    slowly += (within(chance, -1, 1) - slowly) * 0.035;
    quickly += (within(chance, -1, 1) - quickly) * 0.16;
    return Math.exp(slowly * slow + quickly * 0.3);
  };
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
function air(curve: Float32Array, seconds: number, chance: Chance): Sides {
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

/** Long enough that the next has often begun before it is gone. */
export function airGust(chance: Chance): Sides {
  const seconds = within(chance, 13, 22);
  return air(pushes(seconds, Math.floor(within(chance, 3, 6)), chance), seconds, chance);
}

/** How long a stretch of breeze is, and how much of it goes to fading in and out, in seconds. */
export const BREEZE = { seconds: 26, fade: 9 } as const;

/** What moves over open land between the gusts: soft, and never the same for two breaths. */
export function breeze(chance: Chance): Sides {
  const { seconds, fade } = BREEZE;
  const curve = new Float32Array(Math.ceil((seconds * RATE) / STEP) + 1);
  const tumbles = tumbling(chance, 3);
  curve.forEach((_, k) => {
    const t = (k * STEP) / RATE;
    curve[k] = 0.24 * tumbles() * Math.min(t / fade, (seconds - t) / fade, 1);
  });
  return air(curve, seconds, chance);
}
