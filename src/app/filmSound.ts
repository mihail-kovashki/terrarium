import { bytesOf } from "./film";
import type { Sound } from "./mp4";
import { loadRecording, PLACES } from "./recordings";
import type { Mix } from "./soundMix";
import { createSoundscape } from "./soundscape";

const RATE = 48_000;
/** The place is heard this long before the film begins, so that nothing has just started. In seconds. */
const LEAD = 7;
/** The end melts into what was heard before the beginning, because a film goes round and round. In seconds. */
const MELT = 1.5;
/** How often the mix follows the film, in seconds, and how quickly it glides there. */
const [STEP, GLIDE] = [0.25, 0.5];
/**
 * A place in the game is a whisper beside the player's own hands. In a film it
 * is all there is, so its louder moments are brought to about this level, which
 * is heard between other films and still softer than most. A place that hardly makes a sound stays quieter.
 */
const LOUD = 0.072;
const [MOST, HIGHEST] = [55, 0.7];
/** Creatures wait for so long between two calls that a film would often miss them. */
const BUSY = { turn: 1.5, passing: 3 };
/** Coders put a little silence before what they are given, of a length that few of them tell. So they get this much more of the sound first, which the film leaves out. */
const BEFORE = 4096;

/**
 * What a place sounds like during a film, `seconds` long, with an end that fits
 * its beginning. `mix` gives what is heard at each part of it, from 0 to 1.
 * `passing` says that time passes quickly in it.
 */
export async function hearFilm(seconds: number, mix: (part: number) => Mix, passing: boolean): Promise<AudioBuffer> {
  const context = new OfflineAudioContext(2, RATE * (LEAD + seconds), RATE);

  const count = Math.ceil((LEAD + seconds) / STEP);
  const at = (i: number) => mix((((i * STEP - LEAD) / seconds) % 1 + 1) % 1);
  const mixes = Array.from({ length: count }, (_, i) => at(i));
  // One that can't be had is missing in the film, as it is in the game.
  await Promise.allSettled(PLACES.filter((place) => mixes.some(({ layers }) => layers[place] > 0)).map((place) => loadRecording(context, place)));
  const place = createSoundscape(context, context.destination, mixes[0]!, passing ? BUSY.passing : BUSY.turn);
  for (const [i, now] of mixes.entries()) {
    place.glide(now, i * STEP, GLIDE);
    // A layer that has just come needs a moment to find its recording.
    await new Promise((done) => window.setTimeout(done, 0));
    place.plan(i * STEP, (i + 1) * STEP);
  }
  return louder(goRound(await context.startRendering(), seconds));
}

/** Cuts the lead away, and lets the end melt into it. */
function goRound(heard: AudioBuffer, seconds: number): AudioBuffer {
  const { sampleRate, numberOfChannels, length } = heard;
  const [whole, melt] = [seconds * sampleRate, MELT * sampleRate];
  const film = new AudioBuffer({ length: whole, numberOfChannels, sampleRate });
  for (let side = 0; side < numberOfChannels; side++) {
    const from = heard.getChannelData(side);
    const to = film.getChannelData(side);
    to.set(from.subarray(length - whole));
    for (let i = 0; i < melt; i++) {
      const way = (i / melt) * (Math.PI / 2);
      const j = whole - melt + i;
      to[j] = to[j]! * Math.cos(way) + from[length - whole - melt + i]! * Math.sin(way);
    }
  }
  return film;
}

/** Makes the whole film as much louder as its louder moments need. */
function louder(film: AudioBuffer): AudioBuffer {
  const sides = Array.from({ length: film.numberOfChannels }, (_, side) => film.getChannelData(side));
  const size = Math.round(film.sampleRate * 0.4);
  const levels: number[] = [];
  let peak = 0;
  for (let from = 0; from + size <= film.length; from += size) {
    let sum = 0;
    for (const side of sides) {
      for (let i = from; i < from + size; i++) {
        sum += side[i]! ** 2;
        peak = Math.max(peak, Math.abs(side[i]!));
      }
    }
    levels.push(Math.sqrt(sum / size / sides.length));
  }
  levels.sort((a, b) => b - a);
  const moment = levels[Math.floor(levels.length / 6)] ?? 0;
  if (moment === 0) return film;
  const gain = Math.min(LOUD / moment, MOST, HIGHEST / peak);
  for (const side of sides) for (let i = 0; i < side.length; i++) side[i] = side[i]! * gain;
  return film;
}

/** AAC plays everywhere. Where a browser can't write it, Opus plays almost everywhere. */
const CODECS = ["mp4a.40.2", "opus"];

async function settingsFor(): Promise<AudioEncoderConfig | undefined> {
  if (typeof AudioEncoder === "undefined" || typeof AudioData === "undefined") return undefined;
  for (const codec of CODECS) {
    const settings: AudioEncoderConfig = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 128_000 };
    try {
      if ((await AudioEncoder.isConfigSupported(settings)).supported) return settings;
    } catch {
      // This browser doesn't know the name.
    }
  }
  return undefined;
}

/** Whether this browser can put sound into a film. */
export const canHearFilm = async (): Promise<boolean> => !!(await settingsFor());

/**
 * What a decoder has to know about AAC, in a few bytes. Safari gives it inside the two
 * larger descriptions that a file has around it, and a film with those in it twice is silent.
 */
export function innermost(description: Uint8Array): Uint8Array {
  const end = description.length;
  let at = 0;
  // None begins with a 3 by itself.
  if (description[0] !== 3) return description;
  while (at < end) {
    const tag = description[at++]!;
    let length = 0;
    for (let more = true; more && at < end; at++) {
      length = length * 128 + (description[at]! & 127);
      more = description[at]! > 127;
    }
    if (tag === 5) return description.slice(at, at + length);
    // Past what each of the two says about itself, or past one that is of no interest.
    if (tag === 3) at += 3;
    else if (tag === 4) at += 13;
    else at += length;
  }
  return new Uint8Array([0x11, 0x90]);
}

/** Codes a sound that goes round. */
export async function codeSound(heard: AudioBuffer): Promise<Sound> {
  const settings = await settingsFor();
  if (!settings) throw new Error("this browser can't write sound");
  const packets: Uint8Array[] = [];
  let description: Uint8Array | undefined;
  let failure: unknown;
  const encoder = new AudioEncoder({
    output(chunk, about) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push(data);
      const found = about?.decoderConfig?.description;
      if (found) description ??= bytesOf(found);
    },
    error: (error) => void (failure = error),
  });
  const sides = [0, 1].map((side) => heard.getChannelData(side));
  const size = RATE / 10;
  try {
    encoder.configure(settings);
    // A little more at the end as well, for what a coder holds back.
    for (let from = -BEFORE; from < heard.length + BEFORE; from += size) {
      const data = new Float32Array(size * 2);
      for (const [side, all] of sides.entries()) {
        for (let i = 0; i < size; i++) data[side * size + i] = all[(from + i + heard.length) % heard.length]!;
      }
      const piece = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: size, numberOfChannels: 2, timestamp: Math.round(((from + BEFORE) * 1e6) / RATE), data });
      encoder.encode(piece);
      piece.close();
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  if (packets.length === 0) throw new Error("no sound came out");
  const aac = settings.codec !== "opus";
  return {
    codec: aac
      // Two parts, 48,000 times a second, on two sides: what every browser means by these settings.
      ? { name: "mp4a", description: description ? innermost(description) : new Uint8Array([0x11, 0x90]) }
      : { name: "Opus", skip: description && description.length >= 12 ? description[10]! + description[11]! * 256 : 312 },
    rate: RATE,
    each: aac ? 1024 : 960,
    before: BEFORE,
    packets,
  };
}
