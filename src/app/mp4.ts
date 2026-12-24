/** One picture as the encoder gave it, in the order it gave them. */
export interface Coded {
  data: Uint8Array;
  /** Whether it can be shown without any before it. */
  key: boolean;
  /** Which picture of the film it is. An encoder may give a later one first. */
  index: number;
}

export interface Film {
  width: number;
  height: number;
  /** Pictures a second. */
  rate: number;
  /** H.264 brings a description of itself, and VP9 has none. */
  codec: { name: "avc1"; description: Uint8Array } | { name: "vp09"; level: number };
  /** As in a VideoColorSpace, in the numbers that files use. */
  color?: { primaries: number; transfer: number; matrix: number; full: boolean };
  pictures: readonly Coded[];
  /** Left out in a silent film. */
  sound?: Sound | undefined;
}

export interface Sound {
  /** `skip` is what a player leaves out at the start of Opus, in samples. */
  codec: { name: "mp4a"; description: Uint8Array } | { name: "Opus"; skip: number };
  /** Samples a second. */
  rate: number;
  /** Samples in each packet. */
  each: number;
  /** How many samples come before the film begins. They are not heard. */
  before: number;
  packets: readonly Uint8Array[];
}

type Part = Uint8Array | readonly number[];

const join = (parts: readonly Part[]): Uint8Array => {
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const u16 = (value: number) => [(value >>> 8) & 255, value & 255];
const u32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];
const text = (value: string) => [...value].map((letter) => letter.charCodeAt(0));
const box = (name: string, ...parts: Part[]) => {
  const inside = join(parts);
  return join([u32(inside.length + 8), text(name), inside]);
};
/** A box with a version and flags. */
const full = (name: string, flags: number, ...parts: Part[]) => box(name, u32(flags), ...parts);
const none = (count: number) => new Uint8Array(count);
const AS_IT_IS = [u32(0x10000), none(12), u32(0x10000), none(12), u32(0x40000000)].flatMap((part) => [...part]);

/** Ticks for each picture. The film's clock runs at `rate` times this. */
const TICKS = 512;

/** What a track has in the file: how long it is on its own clock, what it is, and its samples in pieces of about a second. */
interface Track {
  id: number;
  clock: number;
  /** On its own clock. */
  length: number;
  /** Where on its clock the film begins. */
  from: number;
  kind: "vide" | "soun";
  /** What the samples are, and what is said about them. */
  entry: Uint8Array;
  more: Uint8Array[];
  /** Ticks for each sample. */
  each: number;
  /** Width and height, for pictures. */
  size: readonly [number, number];
  pieces: (readonly Uint8Array[])[];
}

/** Cuts samples into pieces that last a second. */
const seconds = (samples: readonly Uint8Array[], each: number, clock: number) => {
  const pieces: Uint8Array[][] = [];
  samples.forEach((sample, i) => (pieces[Math.floor((i * each) / clock)] ??= []).push(sample));
  return pieces;
};

/** `starts` says where each piece is in the file, and `whole` how long the film is, on the film's clock. */
function trackBox({ id, clock, length, from, kind, entry, more, each, size: [width, height], pieces }: Track, starts: readonly number[], whole: number) {
  const samples = pieces.flat();
  const table = box(
    "stbl",
    full("stsd", 0, u32(1), entry),
    full("stts", 0, u32(1), u32(samples.length), u32(each)),
    ...more,
    full("stsc", 0, u32(pieces.length), ...pieces.flatMap((piece, i) => [u32(i + 1), u32(piece.length), u32(1)])),
    full("stsz", 0, u32(0), u32(samples.length), ...samples.map((sample) => u32(sample.length))),
    full("stco", 0, u32(starts.length), ...starts.map(u32)),
  );
  const heard = kind === "soun";
  return box(
    "trak",
    full("tkhd", 3, none(8), u32(id), none(4), u32(whole), none(12), u16(heard ? 0x100 : 0), none(2), AS_IT_IS, u32(width * 0x10000), u32(height * 0x10000)),
    ...(from ? [box("edts", full("elst", 0, u32(1), u32(whole), u32(from), u32(0x10000)))] : []),
    box(
      "mdia",
      full("mdhd", 0, none(8), u32(clock), u32(length), u16(0x55c4), none(2)),
      full("hdlr", 0, none(4), text(kind), none(12), text("film\0")),
      box("minf", heard ? full("smhd", 0, none(4)) : full("vmhd", 1, none(8)), box("dinf", full("dref", 0, u32(1), full("url ", 1))), table),
    ),
  );
}

function soundEntry({ codec, rate }: Sound): Uint8Array {
  /** A part of the description of AAC, which counts its own length. */
  const part = (tag: number, ...parts: Part[]) => {
    const inside = join(parts);
    return join([[tag, inside.length], inside]);
  };
  const inside = codec.name === "mp4a"
    ? full("esds", 0, part(3, u16(0), [0], part(4, [0x40, 0x15], none(3), none(8), part(5, codec.description)), part(6, [2])))
    // Two sides, in the usual order, as loud as they are.
    : box("dOps", [0, 2], u16(codec.skip), u32(rate), u16(0), [0]);
  return box(codec.name, none(6), u16(1), none(8), u16(2), u16(16), none(4), u32(rate * 0x10000), inside);
}

/** Puts the pictures of a film and what is heard into an MP4 file, with its contents first, so that it can start at once. */
export function mp4({ width, height, rate, codec, color, pictures, sound }: Film): Uint8Array {
  const clock = rate * TICKS;
  const length = pictures.length * TICKS;
  // Where pictures come out of order, all are shown a little later, and the film is told to start there.
  const late = Math.max(0, ...pictures.map(({ index }, i) => i - index));
  const reordered = pictures.some(({ index }, i) => index !== i);

  const inside = codec.name === "avc1"
    ? box("avcC", codec.description)
    // Profile 0, eight bits, half the colour each way.
    : full("vpcC", 0x1000000, [0, codec.level, 0x82, color?.primaries ?? 1, color?.transfer ?? 1, color?.matrix ?? 1], u16(0));
  const picture = box(
    codec.name,
    none(6), u16(1), none(16), u16(width), u16(height), u32(0x480000), u32(0x480000), none(4), u16(1), none(32), u16(24), [255, 255],
    inside,
    ...(color ? [box("colr", text("nclx"), u16(color.primaries), u16(color.transfer), u16(color.matrix), [color.full ? 128 : 0])] : []),
  );
  const keys = pictures.flatMap(({ key }, i) => (key ? [i + 1] : []));

  const tracks: Track[] = [{
    id: 1, kind: "vide", clock, length, each: TICKS, size: [width, height], entry: picture,
    from: late * TICKS,
    more: [
      ...(reordered ? [full("ctts", 0, u32(pictures.length), ...pictures.flatMap(({ index }, i) => [u32(1), u32((index - i + late) * TICKS)]))] : []),
      full("stss", 0, u32(keys.length), ...keys.map(u32)),
    ],
    pieces: seconds(pictures.map(({ data }) => data), TICKS, clock),
  }];
  if (sound) {
    tracks.push({
      id: 2, kind: "soun", clock: sound.rate, length: sound.packets.length * sound.each, each: sound.each, size: [0, 0], entry: soundEntry(sound), more: [],
      from: sound.before,
      pieces: seconds(sound.packets, sound.each, sound.rate),
    });
  }

  // Pictures and sound take turns, second by second, so that neither has to be looked for far away.
  const contents: Uint8Array[] = [];
  const places = tracks.map((): number[] => []);
  let end = 0;
  for (let i = 0; i < Math.max(...tracks.map(({ pieces }) => pieces.length)); i++) {
    for (const [which, { pieces }] of tracks.entries()) {
      const piece = pieces[i];
      if (!piece) continue;
      places[which]!.push(end);
      contents.push(...piece);
      end += piece.reduce((sum, sample) => sum + sample.length, 0);
    }
  }
  const build = (start: number) =>
    box(
      "moov",
      full("mvhd", 0, none(8), u32(clock), u32(length), u32(0x10000), u16(0x100), none(10), AS_IT_IS, none(24), u32(tracks.length + 1)),
      ...tracks.map((track, i) => trackBox(track, places[i]!.map((place) => start + place), length)),
    );

  const kind = box("ftyp", text("isom"), u32(0x200), text("isomiso2mp41"), text(codec.name === "avc1" ? "avc1" : "iso6"));
  // How long the contents are does not depend on what they say.
  const start = kind.length + build(0).length + 8;
  return join([kind, build(start), box("mdat", ...contents)]);
}
