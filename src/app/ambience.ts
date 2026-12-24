import type { PlaceSound } from "../landscape";

/** Fading in and out takes this long, in seconds, so that a place never starts or stops with a jolt. */
const FADE = 2.5;
/** Single sounds, such as a bird, are planned this far ahead, in seconds. */
const AHEAD = 1.5;

/** Everything a place can sound like. Levels are far below the sounds of putting things down. */
export const LEVEL: Record<PlaceSound, number> = {
  wind: 0.0125,
  waves: 0.01,
  stream: 0.02,
  rain: 0.03,
  crickets: 0.008,
  birds: 0.013,
  drips: 0.013,
  underwater: 0.011,
  leaves: 0.028,
};

export interface Ambience {
  /** Plans single sounds between two times. Only needed when nothing calls it by the clock. */
  plan(from: number, to: number): void;
  /** Fades away and then takes itself apart. */
  stop(): void;
}

export const between = (low: number, high: number) => low + Math.random() * (high - low);

/** The quiet background of a place, made in code like every other sound. */
export function createAmbience(context: BaseAudioContext, output: AudioNode, places: readonly PlaceSound[]): Ambience {
  const all = context.createGain();
  all.gain.value = 0;
  all.gain.setTargetAtTime(1, context.currentTime, FADE / 3);
  all.connect(output);
  const sources: AudioScheduledSourceNode[] = [];
  const planners: ((from: number, to: number) => void)[] = [];
  for (const place of places) {
    const level = context.createGain();
    level.gain.value = LEVEL[place];
    level.connect(all);
    planners.push(MAKERS[place]({ context, output: level, sources }));
  }

  const plan = (from: number, to: number) => {
    for (const planner of planners) planner(from, to);
  };
  let planned = context.currentTime;
  const timer =
    context instanceof AudioContext
      ? window.setInterval(() => {
          // After a sleep there is nothing to catch up with.
          const from = Math.max(planned, context.currentTime);
          planned = context.currentTime + AHEAD;
          if (planned > from) plan(from, planned);
        }, (AHEAD * 1000) / 3)
      : undefined;

  return {
    plan,
    stop() {
      window.clearInterval(timer);
      const now = context.currentTime;
      all.gain.cancelScheduledValues(now);
      all.gain.setTargetAtTime(0, now, FADE / 5);
      for (const source of sources) source.stop(now + FADE);
      window.setTimeout(() => all.disconnect(), FADE * 1000 + 200);
    },
  };
}

export interface Bench {
  context: BaseAudioContext;
  output: AudioNode;
  sources: AudioScheduledSourceNode[];
}

export const NOTHING = () => {};

/** Endless noise through a filter, with a gain to shape it. */
export function bed({ context, output, sources }: Bench, type: BiquadFilterType, frequency: number, q: number, level: number, rate = 1) {
  const source = context.createBufferSource();
  source.buffer = noiseFor(context);
  source.loop = true;
  source.playbackRate.value = rate;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = context.createGain();
  gain.gain.value = level;
  source.connect(filter).connect(gain).connect(output);
  source.start(0, Math.random() * source.buffer.duration);
  sources.push(source);
  return { filter, gain };
}

/** Moves a value slowly up and down for ever. */
export function sway({ context, sources }: Bench, target: AudioParam, seconds: number, by: number) {
  const slow = context.createOscillator();
  slow.frequency.value = 1 / seconds;
  const amount = context.createGain();
  amount.gain.value = by;
  slow.connect(amount).connect(target);
  slow.start();
  sources.push(slow);
}

/** One short tone that glides from one pitch to another. */
export function chirp({ context, output }: Bench, at: number, from: number, to: number, seconds: number, level: number) {
  const tone = context.createOscillator();
  tone.frequency.setValueAtTime(from, at);
  tone.frequency.exponentialRampToValueAtTime(to, at + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + seconds * 0.25);
  gain.gain.exponentialRampToValueAtTime(level * 0.001, at + seconds);
  tone.connect(gain).connect(output);
  tone.start(at);
  tone.stop(at + seconds + 0.02);
  tone.onended = () => gain.disconnect();
}

/** Calls something at uneven times, this many seconds apart, or further apart when `often` is below 1. */
export function nowAndThen(least: number, most: number, play: (at: number) => void, often = () => 1) {
  let next: number | undefined;
  return (from: number, to: number) => {
    next = next === undefined || next < from ? from + between(0, most) : next;
    for (; next < to; next += between(least, most) / often()) play(next);
  };
}

export const MAKERS: Record<PlaceSound, (bench: Bench) => (from: number, to: number) => void> = {
  /** Two layers of air that swell at their own pace, so that gusts never repeat. */
  wind(bench) {
    const low = bed(bench, "bandpass", 260, 0.6, 0.8);
    sway(bench, low.gain.gain, 13, 0.4);
    sway(bench, low.filter.frequency, 17, 90);
    const high = bed(bench, "bandpass", 720, 1.4, 0.22, 0.8);
    sway(bench, high.gain.gain, 7.3, 0.13);
    sway(bench, high.filter.frequency, 11, 220);
    return NOTHING;
  },
  /** A wave comes in, breaks softly and runs back, about every nine seconds. */
  waves(bench) {
    const water = bed(bench, "lowpass", 420, 0.3, 0.5);
    sway(bench, water.gain.gain, 9, 0.36);
    sway(bench, water.filter.frequency, 9, 230);
    const foam = bed(bench, "highpass", 1900, 0.3, 0.06);
    sway(bench, foam.gain.gain, 9, 0.055);
    const far = bed(bench, "lowpass", 260, 0.3, 0.3, 0.7);
    sway(bench, far.gain.gain, 14.5, 0.2);
    return NOTHING;
  },
  stream(bench) {
    bed(bench, "bandpass", 700, 0.8, 0.5);
    const bright = bed(bench, "bandpass", 2300, 0.7, 0.22, 1.3);
    sway(bench, bright.gain.gain, 5.1, 0.06);
    return nowAndThen(0.05, 0.35, (at) => {
      const pitch = between(420, 1150);
      chirp(bench, at, pitch, pitch * between(1.15, 1.5), between(0.03, 0.09), between(0.05, 0.3));
    });
  },
  rain(bench) {
    bed(bench, "highpass", 2600, 0.4, 0.24);
    const roof = bed(bench, "bandpass", 900, 0.5, 0.3, 0.9);
    sway(bench, roof.gain.gain, 19, 0.1);
    return nowAndThen(0.02, 0.2, (at) => {
      const pitch = between(1300, 3400);
      chirp(bench, at, pitch, pitch * 0.72, between(0.012, 0.035), between(0.05, 0.4));
    });
  },
  crickets(bench) {
    // Each has its own pitch and its own patience.
    const singers = [4250, 4620, 3980].map((pitch, i) =>
      nowAndThen(0.9 + i * 0.35, 1.5 + i * 0.8, (at) => {
        const loud = between(0.25, 0.7) / (1 + i * 0.6);
        for (let pulse = 0; pulse < 3 + (i % 2); pulse++) chirp(bench, at + pulse * 0.052, pitch, pitch * 1.01, 0.04, loud);
      }),
    );
    return (from, to) => {
      for (const singer of singers) singer(from, to);
    };
  },
  birds(bench) {
    return nowAndThen(5, 16, (at) => {
      const pitch = between(2300, 3900);
      const notes = Math.floor(between(2, 6));
      const loud = between(0.2, 0.8);
      const up = Math.random() < 0.5;
      for (let note = 0; note < notes; note++) {
        const own = pitch * between(0.92, 1.1);
        chirp(bench, at + note * between(0.12, 0.2), own, own * (up ? between(1.1, 1.3) : between(0.75, 0.92)), between(0.06, 0.13), loud);
      }
    });
  },
  /** A drop falls into water somewhere in the dark, and is heard again from the walls. */
  drips(bench) {
    return nowAndThen(1.6, 7, (at) => {
      const pitch = between(620, 1250);
      const loud = between(0.3, 1);
      for (const [later, share] of [[0, 1], [0.19, 0.3], [0.37, 0.14], [0.58, 0.06]] as const) {
        chirp(bench, at + later, pitch, pitch * 1.7, 0.07, loud * share);
      }
    });
  },
  underwater(bench) {
    const deep = bed(bench, "lowpass", 190, 0.7, 0.8, 0.6);
    sway(bench, deep.filter.frequency, 12, 60);
    sway(bench, deep.gain.gain, 8, 0.2);
    return nowAndThen(1.5, 6, (at) => {
      const bubbles = Math.floor(between(1, 6));
      for (let i = 0; i < bubbles; i++) {
        const pitch = between(240, 520);
        chirp(bench, at + i * between(0.05, 0.12), pitch, pitch * 1.6, 0.06, between(0.05, 0.16));
      }
    });
  },
  leaves(bench) {
    const rustle = bed(bench, "bandpass", 3100, 0.5, 0.5);
    sway(bench, rustle.gain.gain, 6.7, 0.3);
    sway(bench, rustle.gain.gain, 2.9, 0.15);
    return NOTHING;
  },
};

const buffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** Seven seconds of noise with more weight at the bottom, joined so that its end meets its start. */
function noiseFor(context: BaseAudioContext): AudioBuffer {
  const known = buffers.get(context);
  if (known) return known;
  const length = Math.floor(context.sampleRate * 7);
  const overlap = Math.floor(context.sampleRate * 0.5);
  const raw = new Float32Array(length + overlap);
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    a = 0.997 * a + white * 0.029;
    b = 0.985 * b + white * 0.032;
    c = 0.95 * c + white * 0.048;
    raw[i] = (a + b + c + white * 0.05) * 1.6;
  }
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const back = i < overlap ? i / overlap : 1;
    data[i] = raw[i]! * Math.sqrt(back) + (i < overlap ? raw[length + i]! * Math.sqrt(1 - back) : 0);
  }
  buffers.set(context, buffer);
  return buffer;
}
