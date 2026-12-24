import { mp4, type Coded, type Film, type Sound } from "./mp4";

export type FilmName = "turn" | "day" | "year";

/** What the film shows at one moment. Whatever is left out stays as the player has it. */
export interface Moment {
  /** How far the jar has turned, in radians. */
  turned?: number;
  /** From 0 up to 24. */
  hour?: number;
  /** From 0 for spring up to 4. */
  year?: number;
}

/** Each comes back to where it began. */
export const FILMS: Record<FilmName, { seconds: number; at(part: number): Moment }> = {
  turn: { seconds: 12, at: (part) => ({ turned: part * Math.PI * 2 }) },
  // From sunrise to the end of the night.
  day: { seconds: 14, at: (part) => ({ hour: (6.2 + part * 24) % 24 }) },
  // It lingers a little in the middle of each season.
  year: {
    seconds: 16,
    at(part) {
      const season = Math.floor(part * 4);
      const way = part * 4 - season;
      return { year: (season + 0.4 * way + 0.6 * way * way * (3 - 2 * way)) % 4 };
    },
  },
};

export const RATE = 30;
/** Snow, leaves and wind don't come back to where they began, so the end melts into the pictures before the beginning. */
const MELT = 15;
const BITS = 9_000_000;

/** The largest picture that every phone plays: 1080 pixels across the shorter side. Both sides are even, as video wants. */
export function filmSize(ratio: number): { width: number; height: number } {
  const scale = Math.min(1080 / Math.min(ratio, 1), 1920 / Math.max(ratio, 1));
  const even = (value: number) => Math.round(value / 2) * 2;
  return { width: even(ratio * scale), height: even(scale) };
}

/** H.264 plays everywhere, and VP9 almost. */
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "vp09.00.40.08"];

async function settingsFor(width: number, height: number): Promise<VideoEncoderConfig | undefined> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return undefined;
  for (const codec of CODECS) {
    const settings: VideoEncoderConfig = {
      codec, width, height, bitrate: BITS, framerate: RATE,
      ...(codec.startsWith("avc1") ? { avc: { format: "avc" } } : {}),
    };
    try {
      if ((await VideoEncoder.isConfigSupported(settings)).supported) return settings;
    } catch {
      // This browser doesn't know the name.
    }
  }
  return undefined;
}

/** Whether this browser can make a film at all. */
export const canFilm = async (): Promise<boolean> => !!(await settingsFor(1080, 1080));

const PRIMARIES: Record<string, number> = { bt709: 1, bt470bg: 5, smpte170m: 6 };
const TRANSFERS: Record<string, number> = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 };
const MATRICES: Record<string, number> = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
function colorOf(space: VideoColorSpaceInit | undefined): Film["color"] {
  const primaries = PRIMARIES[space?.primaries ?? ""];
  const transfer = TRANSFERS[space?.transfer ?? ""];
  const matrix = MATRICES[space?.matrix ?? ""];
  if (primaries === undefined || transfer === undefined || matrix === undefined) return undefined;
  return { primaries, transfer, matrix, full: !!space?.fullRange };
}

interface Options {
  name: FilmName;
  width: number;
  height: number;
  /** Draws a moment, one picture later than the one before. */
  draw(moment: Moment): HTMLCanvasElement;
  /** What is heard, or nothing for a silent film. */
  sound?: Sound | undefined;
  /** From 0 to 1. */
  progress(part: number): void;
  /** Stops it. */
  signal: AbortSignal;
}

const breathe = () => new Promise<void>((done) => window.setTimeout(done, 0));

/**
 * Makes the film picture by picture. Each takes as long as it takes, so the
 * film is as smooth from a slow computer as from a quick one.
 */
export async function makeFilm({ name, width, height, draw, sound, progress, signal }: Options): Promise<Blob> {
  const settings = await settingsFor(width, height);
  if (!settings) throw new Error("this browser can't make films");
  const { seconds, at } = FILMS[name];
  const count = seconds * RATE;
  const pictures: Coded[] = [];
  let description: Uint8Array | undefined;
  let color: Film["color"];
  let failure: unknown;
  const encoder = new VideoEncoder({
    output(chunk, about) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      pictures.push({ data, key: chunk.type === "key", index: Math.round((chunk.timestamp * RATE) / 1e6) });
      const found = about?.decoderConfig;
      if (!found) return;
      color ??= colorOf(found.colorSpace);
      if (found.description && !description) description = bytesOf(found.description);
    },
    error: (error) => void (failure = error),
  });
  const before: ImageBitmap[] = [];
  try {
    encoder.configure(settings);
    for (let i = -MELT; i < count; i++) {
      await breathe();
      while (encoder.encodeQueueSize > 4 && !failure) await breathe();
      signal.throwIfAborted();
      if (failure) throw failure;
      const picture = draw(at(((i + count) % count) / count));
      if (i < 0) {
        before.push(await createImageBitmap(picture));
      } else {
        const melting = before[i - (count - MELT)];
        if (melting) {
          const ink = picture.getContext("2d")!;
          ink.globalAlpha = (i - (count - MELT) + 1) / (MELT + 1);
          ink.drawImage(melting, 0, 0);
          ink.globalAlpha = 1;
        }
        const frame = new VideoFrame(picture, { timestamp: Math.round((i * 1e6) / RATE), duration: Math.round(1e6 / RATE) });
        encoder.encode(frame, { keyFrame: i % (RATE * 2) === 0 });
        frame.close();
      }
      progress((i + 1 + MELT) / (count + MELT));
    }
    await encoder.flush();
    signal.throwIfAborted();
    if (failure) throw failure;
  } finally {
    for (const picture of before) picture.close();
    if (encoder.state !== "closed") encoder.close();
  }
  const h264 = settings.codec.startsWith("avc1");
  if (pictures.length !== count || (h264 && !description)) throw new Error("the film is not whole");
  const film = mp4({
    width, height, rate: RATE, pictures, sound,
    // Safari says that its H.264 uses the full range of brightness, as the canvas does, but it doesn't. Believed, the film looks pale.
    color: color && h264 ? { ...color, full: false } : color,
    codec: h264 ? { name: "avc1", description: description! } : { name: "vp09", level: 40 },
  });
  return new Blob([film as BlobPart], { type: "video/mp4" });
}

export const bytesOf = (source: AllowSharedBufferSource): Uint8Array =>
  ArrayBuffer.isView(source) ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice() : new Uint8Array(source).slice();
