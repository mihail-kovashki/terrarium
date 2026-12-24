import type { Bench } from "./ambience";

/** Those that a place sounds like, named as its layers. */
export const PLACES = ["leaves", "waves", "stream", "waterfall", "rain", "underwater"] as const;

/** Sounds from outside, where nothing made in code came close. docs/ASSETS.md says where they are from. */
export type Recording = (typeof PLACES)[number] | "hand" | "night" | "cloth";

/** How long a piece is played, and how much of that it shares with the ones before and after, in seconds. */
const [SHORTEST, LONGEST, SHARED] = [15, 24, 4];
/** Two pieces in a row begin at least this far from each other. */
const APART = 7;

const known = new Map<Recording, Promise<AudioBuffer>>();

/** Fetches a recording, only once and only when a place needs it. */
export function loadRecording(context: BaseAudioContext, name: Recording): Promise<AudioBuffer> {
  const loading = known.get(name) ?? fetch(`sounds/${name}.mp3`).then(async (answer) => {
    if (!answer.ok) throw new Error(`${name} answered ${answer.status}`);
    return context.decodeAudioData(await answer.arrayBuffer());
  });
  known.set(name, loading);
  // Without a connection it is tried again the next time.
  loading.catch(() => known.delete(name));
  return loading;
}

/** Two pieces are as loud together as each alone, because they have nothing in common. */
const COMES = Float32Array.from({ length: 33 }, (_, i) => Math.sin((i / 32) * (Math.PI / 2)));
const GOES = COMES.slice().reverse();

/**
 * Plays a recording for ever. Instead of a loop, which one gets to know after a
 * while, a piece from anywhere in it melts into a piece from somewhere else.
 */
export function playRecording({ context, output }: Bench, name: Recording): (from: number, to: number) => void {
  let buffer: AudioBuffer | undefined;
  loadRecording(context, name).then((loaded) => (buffer = loaded), (error: unknown) => console.warn("A sound could not be loaded", error));
  let next = 0;
  let last = -APART;
  return (from, to) => {
    if (!buffer) return;
    for (next = Math.max(next, from); next < to; ) {
      const seconds = SHORTEST + Math.random() * (LONGEST - SHORTEST);
      const room = buffer.duration - seconds;
      let start = Math.random() * room;
      if (Math.abs(start - last) < APART) start = (start + room / 2) % room;
      last = start;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.setValueCurveAtTime(COMES, next, SHARED);
      gain.gain.setValueCurveAtTime(GOES, next + seconds - SHARED, SHARED);
      source.connect(gain).connect(output);
      source.start(next, start, seconds);
      source.onended = () => gain.disconnect();
      next += seconds - SHARED;
    }
  };
}
