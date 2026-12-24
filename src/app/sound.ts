import type { GroundSound, PlaceSound } from "../landscape";
import type { ItemKind } from "../sim/items";
import { SPECIES } from "../sim/species";
import { createAmbience, type Ambience } from "./ambience";
import { createSoundscape, type Soundscape } from "./soundscape";
import { createHandSounds, strokeOf, STROKES, type Handled, type Stroke, type Touch } from "./handSounds";
import type { Mix } from "./soundMix";
import type { Store } from "./storage";
import { keep, readKept } from "./kept";
import { loadRecording, type Recording } from "./recordings";

export const MUTE_KEY = "terrarium.muted";

/** More than this at once only turns to mud, so further ones are left out. */
const MOST_VOICES = 8;
/** A sound that could not start within this time would be out of step with what is seen. */
const TOO_LATE_MS = 200;
/** What lasts for some seconds may begin this much later, in seconds. */
const ONCE_LATE = 1;
/** Audio left running keeps the computer awake, so it rests after this long without a sound. */
const REST_MS = 15_000;
/** A place that can be heard goes on for this long after the last touch. */
const LINGER_MS = 120_000;
/** The output never goes above this, whatever is played together. */
const CEILING = 0.4;

/** How a recording is played once: all of `seconds` with its coming and going, up to `level`. */
export interface Once {
  seconds: number;
  rise: number;
  fall: number;
  level: number;
}

/** A number near the given one, so that no two sounds are quite the same. */
const about = (value: number, spread = 0.1) => value * (1 + (Math.random() * 2 - 1) * spread);

/**
 * The game's sounds, made in code unless `recorded` asks for real ones of what the hand does. Nothing starts before the player has
 * touched the page, and without audio everything here quietly does nothing.
 */
export function createSounds(getStore: () => Store, recorded = false) {
  let muted = readKept(MUTE_KEY, getStore) === "true";
  let touched = false;
  let audio: { context: AudioContext; master: ReturnType<typeof createMaster> } | undefined;
  let soilBed: SoilBed | undefined;
  /** What the bed under the hand sounds like now. */
  let bedOf: Stroke | undefined;
  const hand = recorded ? createHandSounds() : undefined;
  let ground: GroundSound = "soil";
  let places: readonly PlaceSound[] = [];
  /** With the experiment "sounds": how much of everything is heard, instead of `places`. */
  let mix: Mix | undefined;
  let ambience: Ambience | Soundscape | undefined;
  let voices = 0;
  let nextSpray = 0;
  /** Recordings that will soon be played once. */
  const ahead = new Set<Recording>();
  let resting = false;
  /** Something else is heard instead of the place, such as a film of it. */
  let aside = false;
  let timer: number | undefined;

  const hush = () => {
    ambience?.stop();
    ambience = undefined;
  };

  const isSilent = () => !mix && places.length === 0;

  /** Lets the place be heard, once the audio is awake and while somebody is looking. */
  const listen = () => {
    if (ambience || aside || muted || !touched || !audio || isSilent() || document.hidden) return;
    const { context, master } = audio;
    ambience = mix ? createSoundscape(context, master.input, mix) : createAmbience(context, master.input, places);
  };

  const restLater = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(
      () => {
        hush();
        // Time for the place to fade away first.
        timer = window.setTimeout(() => {
          resting = true;
          audio?.context.suspend().catch(() => {});
        }, REST_MS / 4);
      },
      isSilent() ? REST_MS : LINGER_MS,
    );
  };

  const prepare = () => {
    const context = new AudioContext();
    hand?.load(context);
    for (const name of ahead) loadRecording(context, name).catch(() => {});
    return { context, master: createMaster(context) };
  };
  // The first time, the browser has to start its own sound service, and the page would
  // stand still for a fifth of a second. For an audio element it does so in the
  // background, so a silent one goes first. The audio then sleeps until the first click.
  window.setTimeout(() => {
    if (muted || audio) return;
    whenServed(() => {
      if (muted || audio) return;
      try {
        audio = prepare();
        resting = true;
        audio.context.suspend().catch(() => {});
      } catch {
        // The first touch tries again, and says so if there is no sound.
      }
    });
  }, 300);

  /** Starts the audio, or wakes it. Browsers allow this only once the player has done something. */
  const wake = () => {
    if (muted || !touched) return;
    try {
      audio ??= prepare();
      if (resting || audio.context.state !== "running") audio.context.resume().catch(() => {});
      resting = false;
      restLater();
      listen();
    } catch (error) {
      console.warn("There will be no sound.", error);
    }
  };

  const touch = () => {
    // A finger going down does not count yet for the browser, but lifting it does.
    if (navigator.userActivation?.hasBeenActive === false) return;
    touched = true;
    wake();
  };
  for (const type of ["pointerdown", "pointerup", "keydown", "click"]) {
    window.addEventListener(type, touch, { capture: true, passive: true });
  }

  // Nothing should be heard from a page that nobody sees.
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => (document.hidden ? hush() : !resting && listen()));
  }

  /** Runs once the audio is awake, unless that takes so long that the moment has passed. */
  const whenAwake = (play: (context: AudioContext, output: AudioNode) => void) => {
    wake();
    if (muted || !audio) return;
    const { context, master } = audio;
    if (context.state === "running") return play(context, master.input);
    const asked = performance.now();
    context.resume().then(
      () => {
        if (!muted && performance.now() - asked < TOO_LATE_MS) play(context, master.input);
      },
      () => {},
    );
  };

  /** Moves the bed that belongs to this stroke, or starts one. */
  const brush = (context: AudioContext, output: AudioNode, amount: number, stroke: Stroke | undefined) => {
    const buffer = hand?.buffer;
    const now = stroke && buffer ? stroke : undefined;
    if (bedOf === now && soilBed?.move(amount)) return;
    bedOf = now;
    soilBed = createSoilBed(context, output, now && buffer ? { ...STROKES[now], buffer } : crumble(context, ground));
    soilBed.move(amount);
  };

  /** Plays a real sound of the hand, and says whether there is one. */
  const handled = (context: AudioContext, output: AudioNode, touch: Touch, scale: number, after = 0): boolean => {
    if (!hand?.buffer) return false;
    voices++;
    playTake(context, output, hand.buffer, hand.take(touch), scale, after, () => voices--);
    return true;
  };

  return {
    /** Something came to rest on the soil. It can be asked for a little ahead, in seconds. */
    land(kind: ItemKind, scale: number, after = 0) {
      whenAwake((context, output) => {
        if (voices >= MOST_VOICES) return;
        if (SPECIES.has(kind) && handled(context, output, "plant", scale, after)) return;
        voices++;
        playLanding(context, output, kind, scale, after, () => voices--);
      });
    },
    /** A mister sprays. Call it as long as it does. */
    spray() {
      whenAwake((context, output) => {
        if (context.currentTime < nextSpray || voices >= MOST_VOICES) return;
        // A real bottle needs the hand to pump again.
        nextSpray = context.currentTime + (hand?.buffer ? about(0.55, 0.12) : 0.17);
        if (handled(context, output, "spray", 1)) return;
        voices++;
        const voice = createVoice(context, output, about(0.5, 0.12), () => voices--);
        voice.noise({ start: context.currentTime, type: "highpass", frequency: about(4200, 0.1), q: 0.4, attack: 0.05, fade: 0.05, level: 0.05 });
      });
    },
    /** Scissors close: two short clicks of steel, one right after the other. */
    snip() {
      whenAwake((context, output) => {
        if (voices >= MOST_VOICES) return;
        voices++;
        const voice = createVoice(context, output, about(0.5, 0.12), () => voices--);
        const start = context.currentTime;
        voice.noise({ start, type: "bandpass", frequency: about(3600), q: 1.2, attack: 0.012, fade: 0.018, level: 0.07 });
        voice.noise({ start: start + about(0.07, 0.15), type: "bandpass", frequency: about(5200), q: 2.5, attack: 0.002, fade: 0.014, level: 0.13 });
        voice.tone({ start: start + 0.07, from: about(2900, 0.04), attack: 0.002, fade: 0.02, level: 0.012 });
      });
    },
    /** Fetches a recording that is about to be needed. */
    fetch(name: Recording) {
      if (muted) return;
      ahead.add(name);
      if (audio) loadRecording(audio.context, name).catch(() => {});
    },
    /** Plays a recording once. When it can only begin a little late, it still ends in time. What this returns ends it early, within `cutOff` seconds. */
    play(name: Recording, once: Once, cutOff: number): () => void {
      let end: (() => void) | undefined;
      let over = false;
      wake();
      if (muted || !audio) return () => {};
      const { context, master } = audio;
      const asked = performance.now();
      Promise.all([loadRecording(context, name), context.resume()]).then(
        ([buffer]) => {
          const late = (performance.now() - asked) / 1000;
          if (muted || over || late > ONCE_LATE) return;
          end = playOnce(context, master.input, buffer, { ...once, seconds: once.seconds - late }, cutOff, () => {
            // Some browsers let a page be heard before it is touched. It goes back to sleep then.
            if (!touched) context.suspend().catch(() => {});
          });
        },
        (error: unknown) => console.warn("A sound could not be played", error),
      );
      return () => {
        over = true;
        end?.();
      };
    },
    /** Something went into still water. */
    splash(scale: number) {
      whenAwake((context, output) => {
        if (voices >= MOST_VOICES) return;
        voices++;
        playSplash(context, output, scale, () => voices--);
      });
    },
    /** The soil moved by this much, in jar units. Call it as it moves: the sound fades when calls stop. */
    soil(amount: number, by?: Handled) {
      whenAwake((context, output) => brush(context, output, amount, by && strokeOf(by, ground)));
    },
    /** A cloth or a finger went this far over the glass. Without recordings it is silent. */
    wipe(amount: number) {
      if (hand?.buffer) whenAwake((context, output) => brush(context, output, amount, "cloth"));
    },
    /** The next time the ground moves, it sounds like this. */
    setGround(sound: GroundSound = "soil") {
      if (sound === ground) return;
      ground = sound;
      soilBed = undefined;
    },
    /** What can be heard in the place that is showing. */
    setPlace(sounds: readonly PlaceSound[] = []) {
      if (sounds.join() === places.join()) return;
      places = sounds;
      hush();
      if (!resting) listen();
    },
    /** Glides over to another mix. From then on, the mix is what the place sounds like. */
    setMix(to: Mix) {
      const first = !mix;
      mix = to;
      if (ambience && "glide" in ambience) ambience.glide(to);
      else if (first && !resting) listen();
    },
    /** Lets something else be heard instead of the place, until it is called with false. */
    setAside(on: boolean) {
      if (aside === on) return;
      aside = on;
      if (on) hush();
      else if (!resting) listen();
    },
    /** Something grows here for the first time, and the place answers. */
    welcome() {
      if (ambience && "welcome" in ambience) ambience.welcome();
    },
    get muted() {
      return muted;
    },
    setMuted(on: boolean) {
      muted = on;
      audio?.master.setOpen(!on);
      if (on) hush();
      wake();
      keep(MUTE_KEY, String(on), getStore);
    },
  };
}

/** One sample of silence. */
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQIAAAAAAA==";
/** A browser that says nothing about it doesn't keep the sound waiting for longer than this. */
const SERVED_MS = 2000;

/** Runs once the browser can play sound without a wait. Nothing is played, so nobody is asked and nothing is heard. */
function whenServed(ready: () => void): void {
  const silent = new Audio();
  const done = () => {
    window.clearTimeout(timer);
    silent.oncanplaythrough = silent.onerror = null;
    ready();
  };
  const timer = window.setTimeout(done, SERVED_MS);
  silent.oncanplaythrough = silent.onerror = done;
  silent.preload = "auto";
  silent.src = SILENCE;
}

/** Everything goes through here, which keeps many sounds together from getting loud. */
function createMaster(context: BaseAudioContext) {
  const input = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -20;
  limiter.knee.value = 10;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  // The limiter lets the first instant through, so this bends whatever is still too high.
  const ceiling = context.createWaveShaper();
  ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) =>
    CEILING * Math.tanh((i / 1024 - 1) / CEILING),
  );
  input.connect(limiter).connect(ceiling).connect(context.destination);
  return {
    input,
    setOpen(open: boolean) {
      input.gain.setTargetAtTime(open ? 1 : 0, context.currentTime, 0.02);
    },
  };
}

/** Plays what a kind sounds like when it lands. Larger things sound lower and slightly fuller. */
function playLanding(
  context: BaseAudioContext,
  output: AudioNode,
  kind: ItemKind,
  scale: number,
  after = 0,
  done = () => {},
): void {
  const voice = createVoice(context, output, about(0.9 + scale * 0.1, 0.12), done);
  const start = context.currentTime + after;
  const pitch = about(scale ** -0.5, 0.06);

  const leaves = SPECIES.get(kind)?.rustle;
  if (leaves) {
    const { brushes, spread, frequency, fade, level } = leaves;
    for (let i = 0; i < brushes; i++) {
      voice.noise({
        start: start + (i / brushes) * spread * about(1, 0.35),
        type: "bandpass",
        frequency: about(frequency * pitch, 0.25),
        q: 0.8,
        attack: about(0.018, 0.4),
        fade: about(fade, 0.3),
        level: about(level, 0.3) * (1 - (i / brushes) * 0.6),
      });
    }
  } else if (kind === "rock") {
    // A dull body that sinks in pitch, and the soil giving way under it.
    voice.tone({ start, from: 165 * pitch, to: 82 * pitch, attack: 0.006, fade: 0.075, level: 0.26 });
    voice.noise({ start, type: "lowpass", frequency: 420 * pitch, q: 0.5, attack: 0.005, fade: 0.045, level: 0.3 });
  } else if (kind === "wood") {
    // Two ends seldom touch at once, so a second, softer knock follows.
    const second = start + about(0.095, 0.3);
    for (const [at, level, tune] of [[start, 0.13, 1], [second, 0.045, about(1.12, 0.05)]] as const) {
      const base = 310 * pitch * tune;
      voice.tone({ start: at, from: base * 1.04, to: base, attack: 0.002, fade: 0.05, level });
      voice.tone({ start: at, from: base * about(2.42, 0.03), attack: 0.002, fade: 0.022, level: level * 0.4 });
      voice.noise({ start: at, type: "bandpass", frequency: base * 3, q: 1.2, attack: 0.001, fade: 0.012, level: level * 0.9 });
    }
  } else {
    // Something small and hard, set down with care.
    const base = 620 * pitch;
    voice.tone({ start, from: base * 1.03, to: base, attack: 0.002, fade: 0.06, level: 0.09 });
    voice.tone({ start, from: base * about(2.7, 0.04), attack: 0.002, fade: 0.03, level: 0.04 });
    voice.noise({ start, type: "lowpass", frequency: 700 * pitch, q: 0.5, attack: 0.004, fade: 0.03, level: 0.14 });
  }
}

/** Plays one take of a recording. Larger things sound lower, and no two are quite the same. */
function playTake(
  context: BaseAudioContext,
  output: AudioNode,
  buffer: AudioBuffer,
  { from, seconds, level }: { from: number; seconds: number; level: number },
  scale: number,
  after: number,
  done: () => void,
): void {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = about(scale ** -0.35, 0.05);
  const gain = context.createGain();
  gain.gain.value = about(level * (0.8 + scale * 0.2), 0.15);
  source.connect(gain).connect(output);
  source.start(context.currentTime + after, from, seconds);
  source.onended = () => {
    gain.disconnect();
    done();
  };
}

/** Plays the beginning of a recording once, softly in and out. Returns what ends it early. */
function playOnce(context: BaseAudioContext, output: AudioNode, buffer: AudioBuffer, { seconds, rise, fall, level }: Once, cutOff: number, done: () => void): () => void {
  const [start, end] = [context.currentTime, context.currentTime + seconds];
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + rise);
  gain.gain.setValueAtTime(level, end - fall);
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain).connect(output);
  source.start(start, 0, seconds);
  source.onended = () => {
    gain.disconnect();
    done();
  };
  return () => {
    const now = context.currentTime;
    if (now + cutOff >= end) return;
    const { value } = gain.gain;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(value, now);
    gain.gain.linearRampToValueAtTime(0, now + cutOff);
    source.stop(now + cutOff);
  };
}

/** A small round plop, with a drop falling back after it. */
function playSplash(context: BaseAudioContext, output: AudioNode, scale: number, done = () => {}): void {
  const voice = createVoice(context, output, about(0.9, 0.12), done);
  const start = context.currentTime;
  const pitch = about(scale ** -0.5, 0.08);
  // The hollow it leaves closes, so the pitch rises.
  voice.tone({ start, from: 240 * pitch, to: 520 * pitch, attack: 0.008, fade: 0.05, level: 0.17 });
  voice.noise({ start, type: "lowpass", frequency: 900 * pitch, q: 0.5, attack: 0.006, fade: 0.05, level: 0.1 });
  const drop = start + about(0.16, 0.25);
  voice.tone({ start: drop, from: 640 * pitch, to: 1050 * pitch, attack: 0.004, fade: 0.028, level: 0.045 });
}

interface Envelope {
  start: number;
  attack: number;
  /** Time in which it falls to about a third. */
  fade: number;
  level: number;
}

/** One sound made of several parts. It takes itself apart when the last part has ended. */
function createVoice(context: BaseAudioContext, output: AudioNode, level: number, done: () => void) {
  const mix = context.createGain();
  mix.gain.value = level;
  mix.connect(output);
  let parts = 0;

  const play = (source: AudioScheduledSourceNode, last: AudioNode, shape: Envelope) => {
    const { start, attack, fade } = shape;
    const envelope = context.createGain();
    envelope.gain.value = 0;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(shape.level, start + attack);
    envelope.gain.setTargetAtTime(0, start + attack, fade);
    last.connect(envelope).connect(mix);
    parts++;
    source.onended = () => {
      envelope.disconnect();
      if (--parts > 0) return;
      mix.disconnect();
      done();
    };
    // By then it has faded to a thousandth.
    source.stop(start + attack + fade * 7);
  };

  return {
    tone(shape: Envelope & { from: number; to?: number }) {
      const source = context.createOscillator();
      source.frequency.setValueAtTime(shape.from, shape.start);
      if (shape.to) source.frequency.setTargetAtTime(shape.to, shape.start, 0.03);
      source.start(shape.start);
      play(source, source, shape);
    },
    noise(shape: Envelope & { type: BiquadFilterType; frequency: number; q: number }) {
      const source = context.createBufferSource();
      source.buffer = noiseFor(context);
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = shape.type;
      filter.frequency.value = shape.frequency;
      filter.Q.value = shape.q;
      source.connect(filter);
      source.start(shape.start, Math.random() * source.buffer.duration);
      play(source, filter, shape);
    },
  };
}

/** How fast soil moves, in jar units per second, when the crumble is at about two thirds. */
const LIVELY = 0.5;
const SOIL_LEVEL = 0.5;
/** Without news for this long, the soil has stopped. In seconds. */
const SOIL_HOLD = 0.08;
const SOIL_FADE = 0.12;

export type SoilBed = ReturnType<typeof createSoilBed>;

/** Every kind of ground is the same grains, heard faster or slower and through a different window. */
const GROUND_SOUNDS: Record<GroundSound, { rate: number; low: number; high: number; level: number }> = {
  soil: { rate: 1, low: 0, high: 1100, level: 1 },
  // A fine hiss.
  sand: { rate: 2.6, low: 1700, high: 6500, level: 0.8 },
  grit: { rate: 1.25, low: 250, high: 2800, level: 0.7 },
  leaves: { rate: 0.8, low: 1100, high: 5200, level: 0.75 },
  // Soft, with a creak in it.
  snow: { rate: 0.55, low: 350, high: 1500, level: 1.1 },
  pebbles: { rate: 0.5, low: 700, high: 3600, level: 0.8 },
};

/** What a bed is made of. With a part of a recording, that part goes round. */
interface BedSound {
  buffer: AudioBuffer;
  rate?: number;
  from?: number;
  to?: number;
  low: number;
  high: number;
  level: number;
  lively: number;
  hold?: number;
  fade: number;
}

const crumble = (context: BaseAudioContext, ground: GroundSound): BedSound => {
  const sound = GROUND_SOUNDS[ground];
  return { ...sound, level: SOIL_LEVEL * sound.level, buffer: crumbsFor(context), lively: LIVELY, fade: SOIL_FADE };
};

/** A sound that lasts for as long as the hand keeps moving. */
function createSoilBed(context: BaseAudioContext, output: AudioNode, sound: BedSound) {
  const { from = 0, to = sound.buffer.duration, lively, hold = SOIL_HOLD, fade } = sound;
  const source = context.createBufferSource();
  source.buffer = sound.buffer;
  source.loop = true;
  source.loopStart = from;
  source.loopEnd = to;
  source.playbackRate.value = about(sound.rate ?? 1, sound.rate ? 0.12 : 0.05);
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = sound.high;
  const body = context.createBiquadFilter();
  body.type = "highpass";
  body.frequency.value = sound.low;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(body).connect(gain).connect(output);
  source.start(0, from + Math.random() * (to - from));
  source.onended = () => gain.disconnect();

  let last = context.currentTime - 0.1;
  let speed = 0;
  let end = Infinity;
  return {
    /** Returns false once it has faded out for good, when a new one is needed. */
    move(amount: number): boolean {
      const now = context.currentTime;
      if (now >= end) return false;
      // Pointer events come unevenly, so the speed is evened out over a few of them.
      const seconds = Math.min(Math.max(now - last, 1 / 120), Math.max(hold, 0.1));
      last = now;
      speed += (Math.abs(amount) / seconds - speed) * (1 - Math.exp(-seconds / 0.04));
      gain.gain.cancelScheduledValues(now);
      const share = 1 - Math.exp(-speed / lively);
      gain.gain.setTargetAtTime(sound.level * share, now, 0.04);
      gain.gain.setTargetAtTime(0, now + hold, fade);
      // A recording is duller under a slow hand, as it is in life.
      if (sound.rate === undefined) filter.frequency.setTargetAtTime(sound.high * (0.4 + 0.6 * share), now, 0.06);
      end = now + hold + fade * 7;
      source.stop(end);
      return true;
    },
  };
}

/** Makes a buffer once for each audio context and keeps it for as long as that lives. */
function bufferMaker(seconds: number, fill: (data: Float32Array, rate: number) => void) {
  const made = new WeakMap<BaseAudioContext, AudioBuffer>();
  return (context: BaseAudioContext): AudioBuffer => {
    let buffer = made.get(context);
    if (!buffer) {
      buffer = context.createBuffer(1, seconds * context.sampleRate, context.sampleRate);
      fill(buffer.getChannelData(0), context.sampleRate);
      made.set(context, buffer);
    }
    return buffer;
  };
}

const noiseFor = bufferMaker(2, (data) => {
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
});

/** Many tiny grains of earth, scattered so that they wrap around without a seam. */
const crumbsFor = bufferMaker(3, (data, rate) => {
  for (let grain = 0; grain < 600; grain++) {
    const start = Math.floor(Math.random() * data.length);
    const fade = (0.002 + Math.random() * 0.008) * rate;
    const level = 0.1 + 0.5 * Math.random() ** 3;
    for (let i = 0; i < fade * 6; i++) {
      const at = (start + i) % data.length;
      const rise = Math.min(i / (0.001 * rate), 1);
      data[at]! += (Math.random() * 2 - 1) * level * rise * Math.exp(-i / fade);
    }
  }
});
