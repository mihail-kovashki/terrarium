import { bed, between, chirp, LEVEL, MAKERS, NOTHING, nowAndThen, type Bench } from "./ambience";
import { LAYERS, type Layer, type Mix } from "./soundMix";

/** How long a layer takes to come or go, in seconds until about two thirds of the way. */
const GLIDE = 2.5;
/** A layer that nobody hears any more is taken apart after this long. */
const GONE = GLIDE * 6;
/** Single sounds are planned this far ahead, in seconds. */
const AHEAD = 1.5;
/** Less than this is as good as nothing. */
const FAINT = 0.02;
/** How long a bird listens before it answers, in seconds. */
const ANSWER = 1.4;

/** Layers of its own, each as loud as in `LEVEL`: far below the sounds of putting things down. */
const LEVELS: Record<Layer, number> = {
  ...LEVEL,
  birds: 0.012,
  crickets: 0.011,
  bees: 0.011,
  grasshoppers: 0.05,
  frogs: 0.015,
  owl: 0.008,
};

export interface Soundscape {
  /** Turns slowly into another mix, now or at a time still to come. `over` is how long that takes until about two thirds of the way, in seconds. */
  glide(to: Mix, at?: number, over?: number): void;
  /** A bird answers the first plant, if there are birds. Everybody else comes soon enough by themselves. */
  welcome(): void;
  /** Plans single sounds between two times. Only needed when nothing calls it by the clock. */
  plan(from: number, to: number): void;
  /** Fades away and then takes itself apart. */
  stop(): void;
}

/** A layer that is playing. */
interface Playing {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  plan(from: number, to: number): void;
  amount: number;
  /** When it may be taken apart, once there is nothing left of it. */
  end: number;
}

/** The background of a place, mixed from shared layers that come and go one by one. With `busy` above 1, those who live there call that much more often. */
export function createSoundscape(context: BaseAudioContext, output: AudioNode, first: Mix, busy = 1): Soundscape {
  const all = context.createGain();
  all.connect(output);
  const walls = context.createConvolver();
  walls.buffer = echoesFor(context);
  const echo = context.createGain();
  echo.gain.value = first.echo;
  walls.connect(echo).connect(all);
  const playing = new Map<Layer, Playing>();

  const start = (layer: Layer): Playing => {
    const gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(all);
    // What calls from somewhere is heard again from there. Wind and water are all around already.
    if (layer in CALLS || layer === "drips") gain.connect(walls);
    const bench: Bench = { context, output: gain, sources: [] };
    const made: Playing = { gain, sources: bench.sources, plan: NOTHING, amount: 0, end: Infinity };
    const often = () => (0.3 + 0.7 * made.amount) * busy;
    made.plan = (CALLS[layer] ?? MAKERS[layer as keyof typeof MAKERS])(bench, often);
    return made;
  };
  const end = (layer: Layer, { gain, sources }: Playing) => {
    for (const source of sources) source.stop();
    gain.disconnect();
    playing.delete(layer);
  };

  const glide = (to: Mix, now = context.currentTime, over = GLIDE) => {
    echo.gain.setTargetAtTime(to.echo, now, over);
    for (const layer of LAYERS) {
      const amount = to.layers[layer] < FAINT ? 0 : to.layers[layer];
      let one = playing.get(layer);
      if (!one) {
        if (amount === 0) continue;
        playing.set(layer, (one = start(layer)));
      }
      if (Math.abs(amount - one.amount) < 0.005) continue;
      one.amount = amount;
      one.end = amount === 0 ? now + GONE : Infinity;
      one.gain.gain.setTargetAtTime(LEVELS[layer] * amount, now, over);
    }
  };
  const plan = (from: number, to: number) => {
    for (const [layer, one] of playing) {
      if (one.end <= context.currentTime) end(layer, one);
      else if (one.amount > 0) one.plan(from, to);
    }
  };
  glide(first);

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
    glide,
    plan,
    welcome() {
      const birds = playing.get("birds");
      if (!birds || birds.amount === 0) return;
      const gain = context.createGain();
      // On its own, because the birds are only just coming, and nearer than they will be.
      gain.gain.value = LEVELS.birds * 2 * Math.sqrt(birds.amount);
      gain.connect(all);
      gain.connect(walls);
      const after = flute(aside({ context, output: gain, sources: [] }, 0.35), context.currentTime + ANSWER);
      window.setTimeout(() => gain.disconnect(), (after - context.currentTime + 3) * 1000);
    },
    stop() {
      window.clearInterval(timer);
      all.gain.setTargetAtTime(0, context.currentTime, 0.5);
      window.setTimeout(() => {
        for (const [layer, one] of [...playing]) end(layer, one);
        all.disconnect();
      }, 3000);
    },
  };
}

/** The same bench a little to the left (below 0) or the right. */
function aside({ context, output, sources }: Bench, where: number): Bench {
  const pan = context.createStereoPanner();
  pan.pan.value = where;
  pan.connect(output);
  return { context, output: pan, sources };
}

/** A held tone with soft ends, as a flute or an owl makes. With `beats` it trembles that many times a second. */
function note({ context, output }: Bench, at: number, from: number, to: number, seconds: number, level: number, beats = 0) {
  const tone = context.createOscillator();
  tone.frequency.setValueAtTime(from, at);
  tone.frequency.linearRampToValueAtTime(to, at + seconds);
  const gain = context.createGain();
  const soft = Math.min(seconds * 0.35, 0.12);
  gain.gain.setValueAtTime(0, at);
  if (beats === 0) {
    gain.gain.linearRampToValueAtTime(level, at + soft);
    gain.gain.setValueAtTime(level, at + seconds - soft);
  } else {
    const count = Math.round(seconds * beats);
    for (let beat = 0; beat < count; beat++) {
      gain.gain.linearRampToValueAtTime(level * (0.5 + (0.5 * beat) / count), at + (beat + 0.5) / beats);
      gain.gain.linearRampToValueAtTime(level * 0.12, at + (beat + 1) / beats);
    }
  }
  gain.gain.linearRampToValueAtTime(0, at + seconds + (beats === 0 ? 0 : 0.05));
  tone.connect(gain).connect(output);
  tone.start(at);
  tone.stop(at + seconds + 0.06);
  tone.onended = () => gain.disconnect();
}

/** Slow and like a flute, never twice the same, with a little twitter at the end. Gives the time at which it is over. */
function flute(bench: Bench, at: number): number {
  let when = at;
  for (let i = Math.floor(between(3, 7)); i > 0; i--) {
    const [pitch, seconds] = [between(1500, 2600), between(0.13, 0.32)];
    note(bench, when, pitch, pitch * between(0.88, 1.14), seconds, between(0.35, 0.6));
    when += seconds + between(0.02, 0.09);
  }
  for (let i = 0; i < 3; i++) chirp(bench, when + i * 0.07, between(3600, 4600), between(3400, 5000), 0.05, 0.1);
  return when + 0.2;
}

type Caller = (bench: Bench, often: () => number) => (from: number, to: number) => void;

const together = (...callers: ((from: number, to: number) => void)[]) => (from: number, to: number) => {
  for (const caller of callers) caller(from, to);
};

/** Creatures, each with a place of its own. They call more often when there are more of them. */
const CALLS: Partial<Record<Layer, Caller>> = {
  birds(bench, often) {
    // At dawn they answer each other.
    const sing = () => often() * 1.6;
    const [near, left, far] = [aside(bench, 0.35), aside(bench, -0.6), aside(bench, 0.75)];
    return together(
      nowAndThen(9, 24, (at) => flute(near, at), sing),
      // Two notes, over and over.
      nowAndThen(14, 38, (at) => {
        const [high, low] = [between(3900, 4300), between(3100, 3400)];
        const loud = between(0.15, 0.32);
        for (let i = 0; i < Math.floor(between(3, 6)); i++) {
          note(left, at + i * 0.34, high, high * 0.98, 0.11, loud);
          note(left, at + i * 0.34 + 0.15, low, low * 0.98, 0.13, loud);
        }
      }, sing),
      // A trill that runs down, further off.
      nowAndThen(20, 50, (at) => {
        const [top, count, loud] = [between(4300, 5000), Math.floor(between(9, 15)), between(0.1, 0.22)];
        for (let i = 0; i < count; i++) {
          const pitch = top * (1 - (0.3 * i) / count);
          chirp(far, at + i * 0.075, pitch * 1.06, pitch * 0.94, 0.06, loud * (0.5 + (0.5 * i) / count));
        }
      }, sing),
    );
  },
  /** One comes by, and its hum falls a little as it passes. */
  bees(bench, often) {
    const { context, output } = bench;
    return nowAndThen(12, 40, (at) => {
      const [seconds, pitch, side] = [between(3.5, 6), between(190, 235), Math.random() < 0.5 ? -1 : 1];
      const hum = context.createOscillator();
      hum.type = "sawtooth";
      hum.frequency.setValueAtTime(pitch * 1.03, at);
      for (let part = 1; part <= 8; part++) {
        hum.frequency.linearRampToValueAtTime(pitch * (1.03 - 0.06 * (part / 8)) * between(0.985, 1.015), at + (seconds * part) / 8);
      }
      const dull = context.createBiquadFilter();
      dull.frequency.value = 800;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.08, at + seconds * 0.25);
      gain.gain.linearRampToValueAtTime(between(0.5, 0.9), at + seconds * 0.5);
      gain.gain.linearRampToValueAtTime(0.07, at + seconds * 0.78);
      gain.gain.linearRampToValueAtTime(0, at + seconds);
      const pan = context.createStereoPanner();
      pan.pan.setValueAtTime(-0.8 * side, at);
      pan.pan.linearRampToValueAtTime(0.8 * side, at + seconds);
      hum.connect(dull).connect(gain).connect(pan).connect(output);
      hum.start(at);
      hum.stop(at + seconds);
      hum.onended = () => pan.disconnect();
    }, often);
  },
  /** A dry rasp that swells and stops. */
  grasshoppers(bench, often) {
    const singers = [-0.7, 0.2, 0.8].map((where, i) => {
      const rasp = bed(aside(bench, where), "bandpass", 6400 + i * 700, 2.5, 0, 1.3 + i * 0.1);
      return nowAndThen(2.5 + i, 8 + i * 2, (at) => {
        const [count, pace, loud] = [Math.floor(between(8, 20)), between(17, 22), between(0.4, 1) / (1 + i * 0.4)];
        const { gain } = rasp.gain;
        gain.setValueAtTime(0, at);
        for (let beat = 0; beat < count; beat++) {
          gain.linearRampToValueAtTime(loud * Math.min(0.3 + (beat / count) * 1.4, 1), at + (beat + 0.4) / pace);
          gain.linearRampToValueAtTime(0, at + (beat + 0.9) / pace);
        }
      }, often);
    });
    return together(...singers);
  },
  /** Three of them, each with its own pitch and patience. */
  crickets(bench, often) {
    const singers = [4250, 4620, 3980].map((pitch, i) => {
      const own = aside(bench, [-0.5, 0.7, 0.1][i]!);
      return nowAndThen(0.9 + i * 0.35, 1.5 + i * 0.8, (at) => {
        const loud = between(0.25, 0.7) / (1 + i * 0.6);
        for (let pulse = 0; pulse < 3 + (i % 2); pulse++) chirp(own, at + pulse * 0.052, pitch, pitch * 1.01, 0.04, loud);
      }, often);
    });
    return together(...singers);
  },
  /** A low creak from the bank, and often an answer. */
  frogs(bench, often) {
    const [one, other] = [aside(bench, -0.4), aside(bench, 0.6)];
    const croak = (from: Bench, at: number, pitch: number, loud: number) => {
      for (let pulse = 0; pulse < 8; pulse++) {
        const rise = Math.min(0.4 + pulse * 0.15, 1);
        chirp(from, at + pulse * 0.042, pitch, pitch * 0.94, 0.036, loud * rise);
        chirp(from, at + pulse * 0.042, pitch * 2.02, pitch * 1.9, 0.03, loud * rise * 0.45);
      }
    };
    return nowAndThen(5, 17, (at) => {
      const loud = between(0.4, 0.8);
      croak(one, at, between(510, 560), loud);
      if (Math.random() < 0.6) croak(other, at + between(0.6, 1.1), between(610, 680), loud * 0.6);
    }, often);
  },
  /** One long call, a wait, and a trembling one. It is far away. */
  owl(bench, often) {
    const far = aside(bench, -0.7);
    return nowAndThen(35, 95, (at) => {
      const pitch = between(720, 800);
      note(far, at, pitch * 0.97, pitch, 0.75, 0.6);
      const again = at + between(2.6, 3.8);
      note(far, again, pitch * 0.96, pitch * 0.98, 0.12, 0.25);
      note(far, again + 0.45, pitch * 0.98, pitch, 0.9, 0.5, 11);
      note(far, again + 1.36, pitch, pitch * 0.93, 0.6, 0.5);
    }, often);
  },
};

const echoes = new WeakMap<BaseAudioContext, AudioBuffer>();

/** What comes back from the walls of a place: noise that dies away in a second and a half, different on each side. */
function echoesFor(context: BaseAudioContext): AudioBuffer {
  const known = echoes.get(context);
  if (known) return known;
  const { sampleRate } = context;
  const buffer = context.createBuffer(2, Math.floor(sampleRate * 1.6), sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = buffer.getChannelData(side);
    let dull = 0;
    for (let i = Math.floor(sampleRate * 0.02); i < data.length; i++) {
      const t = i / sampleRate;
      // High tones are swallowed first.
      dull += (Math.random() * 2 - 1 - dull) * (0.15 + 0.6 * Math.exp(-t * 4));
      data[i] = dull * Math.exp(-t * 4.2);
    }
  }
  echoes.set(context, buffer);
  return buffer;
}
